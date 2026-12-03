import { appointmentState } from '../appointment-state'
import { compareDateTime, formatShortDate, toMinutes, type ClockTime, type IsoDate } from '../date-time'
import {
  employeeName,
  type Absence,
  type AbsenceReason,
  type Appointment,
  type CommandContext,
  type Database,
  type Notification,
  type Recovery,
  type RecoveryDecision,
  type RecoveryEventKind,
  type ScheduleChange,
} from '../model'
import { absenceLabel, appointmentContext, nameOf } from '../lookups'
import { notificationsForChange } from '../notifications'
import { absenceDuringAppointment, absenceOverlaps } from '../scheduling/constraints'
import { planRecovery, type PlanItem, type RecoveryPlan } from '../scheduling/planner'
import { appointmentEndMin } from '../scheduling/working-time'
import { nextId, nextIds } from './ids'

export type CommandResult = { ok: true; db: Database; recoveryId?: string } | { ok: false; error: string }

export type ReportAbsenceInput = {
  employeeId: string
  startDate: IsoDate
  startTime?: ClockTime
  endDate: IsoDate
  endTime?: ClockTime
  reason: AbsenceReason
  verification?: { method: 'certificate_seen' | 'supervisor_approved'; by: string }
}

const DRAFT_ACTIVE_ERROR = 'Finish or discard the current recovery draft first.'

export function activeDraft(db: Database): Recovery | undefined {
  return db.recoveries.find((recovery) => recovery.status === 'draft')
}

function event(ctx: CommandContext, kind: RecoveryEventKind, text: string): Recovery['events'][number] {
  return { at: ctx.now, kind, text }
}

function absentEmployeeIdOf(db: Database, recovery: Recovery): string | undefined {
  return db.absences.find((absence) => absence.id === recovery.absenceId)?.employeeId
}

export function planForRecovery(db: Database, recovery: Recovery): RecoveryPlan | undefined {
  const absentEmployeeId = absentEmployeeIdOf(db, recovery)
  const liveIds = recovery.appointmentIds.filter((id) => db.appointments.some((appointment) => appointment.id === id))
  return absentEmployeeId ? planRecovery(db, liveIds, absentEmployeeId, recovery.decisions) : undefined
}

function planSummary(plan: RecoveryPlan): string {
  const unresolved = plan.items.filter((item) => item.kind === 'unresolved').length
  return `Recommendations generated: ${plan.items.length - unresolved} proposed, ${unresolved} unresolved`
}

/** The reason reportAbsence would reject the input, or undefined when it is acceptable. */
export function validateAbsenceInput(db: Database, input: ReportAbsenceInput): string | undefined {
  if (!db.employees.some((employee) => employee.id === input.employeeId)) return 'Choose an employee.'
  if (input.endDate < input.startDate) return 'The end date is before the start date.'
  if (
    input.startDate === input.endDate &&
    input.startTime &&
    input.endTime &&
    toMinutes(input.endTime) <= toMinutes(input.startTime)
  ) {
    return 'The end time must be after the start time.'
  }
  return undefined
}

export type AbsenceWindow = Pick<Absence, 'employeeId' | 'startDate' | 'startTime' | 'endDate' | 'endTime'>

/** The scheduled jobs an absence takes the employee away from; also previews a report before it is saved. */
export function appointmentsAffectedBy(db: Database, window: AbsenceWindow): Appointment[] {
  const span = { ...window, status: 'reported' as const }
  return db.appointments
    .filter(
      (appointment) =>
        appointment.status === 'scheduled' &&
        appointment.assignedEmployeeIds.includes(window.employeeId) &&
        absenceOverlaps(span, appointment.date, toMinutes(appointment.start), appointmentEndMin(appointment)),
    )
    .sort((a, b) => compareDateTime(a, b) || a.id.localeCompare(b.id))
}

/**
 * Saves the absence, cancels the employee's office visits inside it, and opens a
 * draft recovery for the affected appointments. Appointments stay assigned to the
 * absent employee until approval, so they surface as conflicts.
 */
export function reportAbsence(db: Database, input: ReportAbsenceInput, ctx: CommandContext): CommandResult {
  if (activeDraft(db)) return { ok: false, error: DRAFT_ACTIVE_ERROR }
  const invalid = validateAbsenceInput(db, input)
  if (invalid) return { ok: false, error: invalid }

  const absence: Absence = {
    id: nextId('AB', db.absences),
    employeeId: input.employeeId,
    startDate: input.startDate,
    ...(input.startTime ? { startTime: input.startTime } : {}),
    endDate: input.endDate,
    ...(input.endTime ? { endTime: input.endTime } : {}),
    reason: input.reason,
    status: input.verification ? 'approved' : 'reported',
    ...(input.verification ? { verification: { ...input.verification, at: ctx.now } } : {}),
    createdBy: ctx.user.name,
    createdAt: ctx.now,
  }
  const affected = appointmentsAffectedBy(db, absence)

  const withAbsence: Database = {
    ...db,
    absences: [...db.absences, absence],
    workTimeEntries: db.workTimeEntries.map((entry) =>
      entry.employeeId === input.employeeId &&
      entry.status !== 'cancelled' &&
      absenceOverlaps(absence, entry.date, toMinutes(entry.start), toMinutes(entry.end))
        ? { ...entry, status: 'cancelled' }
        : entry,
    ),
  }
  if (affected.length === 0) return { ok: true, db: withAbsence }

  const employee = db.employees.find((candidate) => candidate.id === input.employeeId)
  const absentName = employee ? employeeName(employee) : input.employeeId
  const appointmentIds = affected.map((appointment) => appointment.id)
  const plan = planRecovery(withAbsence, appointmentIds, input.employeeId, {})
  const days = new Set(affected.map((appointment) => appointment.date)).size
  const recovery: Recovery = {
    id: nextId('R', db.recoveries),
    absenceId: absence.id,
    appointmentIds,
    status: 'draft',
    decisions: {},
    events: [
      event(ctx, 'absence_registered', `Absence registered for ${absentName}: ${absenceLabel(absence)}`),
      event(ctx, 'appointments_identified', `${affected.length} affected appointment${affected.length === 1 ? '' : 's'} identified over ${days} day${days === 1 ? '' : 's'}`),
      event(ctx, 'recommendations_generated', planSummary(plan)),
    ],
    snapshot: { absentEmployeeName: absentName, absenceLabel: absenceLabel(absence) },
    createdAt: ctx.now,
  }
  return { ok: true, db: { ...withAbsence, recoveries: [...withAbsence.recoveries, recovery] }, recoveryId: recovery.id }
}

export type ReplacementLink = { absenceId: string; parentRecoveryId?: string }

/**
 * The absence a "Find replacement" follow-up recovers from. An unresolved job
 * links through its latest approved change; an absent assignee links through
 * the absence itself. Other states have nothing to recover.
 */
export function replacementLink(db: Database, appointment: Appointment): ReplacementLink | undefined {
  const state = appointmentState(appointment, db)
  if (state === 'unresolved') {
    const latest = db.scheduleChanges.findLast((change) => change.appointmentId === appointment.id && change.status === 'approved')
    const recovery = db.recoveries.find((candidate) => candidate.id === latest?.recoveryId)
    // Only a change that left the job short links back. A job emptied later, by a deletion for example, has no absence behind it.
    if (!latest || latest.newEmployeeIds.length >= appointment.requiredStaff || !recovery) return undefined
    return { absenceId: recovery.absenceId, parentRecoveryId: recovery.id }
  }
  if (state === 'conflict') {
    const absence = appointment.assignedEmployeeIds
      .map((employeeId) => absenceDuringAppointment(db, employeeId, appointment))
      .find((candidate) => candidate !== undefined)
    if (!absence) return undefined
    const parent = db.recoveries.findLast(
      (recovery) => recovery.status !== 'draft' && recovery.absenceId === absence.id && recovery.appointmentIds.includes(appointment.id),
    )
    return parent ? { absenceId: absence.id, parentRecoveryId: parent.id } : { absenceId: absence.id }
  }
  return undefined
}

/** Opens a draft recovery for one appointment, linked to its absence and the recovery it follows up. */
export function startReplacement(db: Database, input: { appointmentId: string }, ctx: CommandContext): CommandResult {
  if (activeDraft(db)) return { ok: false, error: DRAFT_ACTIVE_ERROR }
  const appointment = db.appointments.find((candidate) => candidate.id === input.appointmentId)
  const link = appointment && replacementLink(db, appointment)
  const absence = link && db.absences.find((candidate) => candidate.id === link.absenceId)
  if (!appointment || !link || !absence) return { ok: false, error: 'This appointment has no absence to recover from.' }

  const absentName = nameOf(db, absence.employeeId)
  const target = `${appointmentContext(db, appointment).customerName} ${formatShortDate(appointment.date)}`
  const startedText = link.parentRecoveryId
    ? `Find replacement started for ${target}, follow-up to ${link.parentRecoveryId}`
    : `Find replacement started for ${target}, for ${absentName}’s absence`
  const appointmentIds = [appointment.id]
  const plan = planRecovery(db, appointmentIds, absence.employeeId, {})
  const recovery: Recovery = {
    id: nextId('R', db.recoveries),
    absenceId: absence.id,
    ...(link.parentRecoveryId ? { parentRecoveryId: link.parentRecoveryId } : {}),
    appointmentIds,
    status: 'draft',
    decisions: {},
    events: [event(ctx, 'replacement_started', startedText), event(ctx, 'recommendations_generated', planSummary(plan))],
    snapshot: { absentEmployeeName: absentName, absenceLabel: absenceLabel(absence) },
    createdAt: ctx.now,
  }
  return { ok: true, db: { ...db, recoveries: [...db.recoveries, recovery] }, recoveryId: recovery.id }
}

function decisionText(db: Database, appointmentLabel: string, decision: RecoveryDecision | null): string {
  if (!decision) return `${appointmentLabel}: back to the recommendation`
  switch (decision.kind) {
    case 'employee':
      return `${appointmentLabel}: ${nameOf(db, decision.employeeId)} chosen`
    case 'override':
      return `${appointmentLabel}: manual override to ${nameOf(db, decision.employeeId)} (“${decision.reason}”)`
    case 'unresolved':
      return `${appointmentLabel}: left unresolved`
  }
}

/** Records one supervisor choice; `null` returns the appointment to the recommendation. */
export function updateDraft(
  db: Database,
  input: { recoveryId: string; appointmentId: string; decision: RecoveryDecision | null },
  ctx: CommandContext,
): CommandResult {
  const recovery = db.recoveries.find((candidate) => candidate.id === input.recoveryId)
  if (!recovery || recovery.status !== 'draft') return { ok: false, error: 'This recovery is no longer a draft.' }
  if (!recovery.appointmentIds.includes(input.appointmentId)) return { ok: false, error: 'That appointment is not part of this recovery.' }
  if (input.decision?.kind === 'override' && input.decision.reason.trim() === '') {
    return { ok: false, error: 'A manual override needs a reason.' }
  }
  const appointment = db.appointments.find((candidate) => candidate.id === input.appointmentId)
  const label = appointment ? `${appointmentContext(db, appointment).customerName} ${formatShortDate(appointment.date)}` : input.appointmentId
  const decisions = { ...recovery.decisions }
  if (input.decision) decisions[input.appointmentId] = input.decision
  else delete decisions[input.appointmentId]
  const updated: Recovery = {
    ...recovery,
    decisions,
    events: [...recovery.events, event(ctx, 'decision', decisionText(db, label, input.decision))],
  }
  return { ok: true, db: { ...db, recoveries: db.recoveries.map((candidate) => (candidate.id === recovery.id ? updated : candidate)) } }
}

/** Closes the draft. The absence and its schedule conflicts stay. */
export function discardRecovery(db: Database, input: { recoveryId: string }, ctx: CommandContext): CommandResult {
  const recovery = db.recoveries.find((candidate) => candidate.id === input.recoveryId)
  if (!recovery || recovery.status !== 'draft') return { ok: false, error: 'This recovery is no longer a draft.' }
  const discarded: Recovery = {
    ...recovery,
    status: 'discarded',
    events: [...recovery.events, event(ctx, 'discarded', `Draft discarded by ${ctx.user.name}`)],
  }
  return { ok: true, db: { ...db, recoveries: db.recoveries.map((candidate) => (candidate.id === recovery.id ? discarded : candidate)) } }
}

function changeDecision(item: PlanItem): ScheduleChange['decision'] {
  if (item.kind === 'unresolved') return 'unresolved'
  if (item.kind === 'override') return 'substituted'
  return item.decision
}

/**
 * Applies the whole plan as one new database: reassignments, one ScheduleChange
 * per appointment (unresolved included) with display snapshots, simulated
 * notifications and the approved recovery. The caller saves it once.
 */
export function approveRecovery(db: Database, input: { recoveryId: string }, ctx: CommandContext): CommandResult {
  const recovery = db.recoveries.find((candidate) => candidate.id === input.recoveryId)
  if (!recovery || recovery.status !== 'draft') return { ok: false, error: 'This recovery is no longer a draft.' }
  const absentEmployeeId = absentEmployeeIdOf(db, recovery)
  const plan = planForRecovery(db, recovery)
  if (!absentEmployeeId || !plan) return { ok: false, error: 'The absence for this recovery no longer exists.' }
  const conflicting = plan.items.filter((item) => item.kind === 'assigned' && item.violations.length > 0)
  if (conflicting.length > 0) {
    return { ok: false, error: 'Some choices no longer fit the plan. Pick another cleaner, leave them unresolved or use a manual override.' }
  }

  const changeIds = nextIds('SC', db.scheduleChanges, plan.items.length)
  const changes: ScheduleChange[] = []
  const notifications: Notification[] = []
  const appointments = db.appointments.map((appointment) => {
    const itemIndex = plan.items.findIndex((item) => item.appointmentId === appointment.id)
    if (itemIndex === -1) return appointment
    const item = plan.items[itemIndex]
    const newEmployeeIds = [...(plan.overlay.get(appointment.id) ?? appointment.assignedEmployeeIds)]
    const { customerName, propertyLabel, end } = appointmentContext(db, appointment)
    const topRanked = plan.candidates.find((entry) => entry.appointmentId === appointment.id)?.ranked[0]
    const change: ScheduleChange = {
      id: changeIds[itemIndex],
      recoveryId: recovery.id,
      appointmentId: appointment.id,
      reason: 'employee_absence',
      decision: changeDecision(item),
      originalEmployeeIds: appointment.assignedEmployeeIds,
      newEmployeeIds,
      ...(item.kind === 'override' ? { override: { reason: item.reason, violations: item.violations.map((finding) => finding.message) } } : {}),
      snapshot: {
        customerName,
        propertyLabel,
        date: appointment.date,
        start: appointment.start,
        end,
        originalNames: appointment.assignedEmployeeIds.map((id) => nameOf(db, id)),
        newNames: newEmployeeIds.map((id) => nameOf(db, id)),
        ...(topRanked ? { recommended: { name: nameOf(db, topRanked.employeeId), score: topRanked.score.total } } : {}),
        ...(item.kind === 'unresolved' ? { unresolvedReason: item.reason } : {}),
      },
      changedBy: ctx.user.name,
      status: 'approved',
      createdAt: ctx.now,
      approvedAt: ctx.now,
    }
    changes.push(change)
    for (const draft of notificationsForChange(db, appointment, change, absentEmployeeId)) {
      notifications.push({ ...draft, id: nextId('N', [...db.notifications, ...notifications]), createdAt: ctx.now })
    }
    return { ...appointment, assignedEmployeeIds: newEmployeeIds, updatedAt: ctx.now }
  })

  const unresolvedCount = plan.items.filter((item) => item.kind === 'unresolved').length
  const approved: Recovery = {
    ...recovery,
    status: 'approved',
    approvedAt: ctx.now,
    approvedBy: ctx.user.name,
    events: [
      ...recovery.events,
      event(ctx, 'approved', `Approved by ${ctx.user.name}: ${changes.length - unresolvedCount} reassigned, ${unresolvedCount} unresolved`),
      event(ctx, 'notifications_generated', `${notifications.length} simulated notifications generated`),
    ],
  }
  return {
    ok: true,
    recoveryId: recovery.id,
    db: {
      ...db,
      appointments,
      recoveries: db.recoveries.map((candidate) => (candidate.id === recovery.id ? approved : candidate)),
      scheduleChanges: [...db.scheduleChanges, ...changes],
      notifications: [...db.notifications, ...notifications],
    },
  }
}
