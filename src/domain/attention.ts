import { appointmentState, approvedChangesFor, originalAssignment, type AppointmentState } from './appointment-state'
import { replacementLink } from './commands/recovery'
import { compareDateTime, type ClockTime, type IsoDate } from './date-time'
import { absenceLabel, appointmentContext, nameOf } from './lookups'
import type { Appointment, Database } from './model'
import { absenceDuringAppointment } from './scheduling/constraints'

export type AttentionKind = 'unresolved' | 'absent_assignee' | 'override'

export type AttentionItem = {
  appointmentId: string
  date: IsoDate
  start: ClockTime
  kind: AttentionKind
  title: string
  explanation: string
  canFindReplacement: boolean
}

/** States that need the supervisor; the order is the rail's priority within a day. */
const ATTENTION_KIND_BY_STATE: Partial<Record<AppointmentState, AttentionKind>> = {
  unresolved: 'unresolved',
  conflict: 'absent_assignee',
  override: 'override',
}
const KIND_PRIORITY: AttentionKind[] = ['unresolved', 'absent_assignee', 'override']

function sentence(text: string): string {
  return /[.!?]$/.test(text) ? text : `${text}.`
}

function unresolvedExplanation(db: Database, appointment: Appointment): string {
  const { originalNames } = originalAssignment(db, appointment.id)
  const latestReason = approvedChangesFor(db, appointment.id).at(-1)?.snapshot.unresolvedReason
  if (originalNames.length > 0) {
    return [`Unresolved: originally ${originalNames.join(' and ')}.`, latestReason && sentence(latestReason)].filter(Boolean).join(' ')
  }
  const assignedCount = appointment.assignedEmployeeIds.length
  const needed = `needs ${appointment.requiredStaff} cleaner${appointment.requiredStaff === 1 ? '' : 's'}`
  return `Unresolved: ${needed}, ${assignedCount === 0 ? 'none' : assignedCount} assigned.`
}

function absentAssigneeExplanation(db: Database, appointment: Appointment): string {
  return appointment.assignedEmployeeIds
    .flatMap((employeeId) => {
      const absence = absenceDuringAppointment(db, employeeId, appointment)
      return absence ? [`Assigned to ${nameOf(db, employeeId)}, who is absent (${absenceLabel(absence)}).`] : []
    })
    .join(' ')
}

function overrideExplanation(db: Database, appointment: Appointment): string {
  const override = approvedChangesFor(db, appointment.id).at(-1)?.override
  if (!override) return 'Manual override.'
  const breaks = override.violations.length > 0 ? ` Breaks: ${override.violations.join('; ')}.` : ''
  return `Manual override: ${sentence(override.reason)}${breaks}`
}

const EXPLAIN: Record<AttentionKind, (db: Database, appointment: Appointment) => string> = {
  unresolved: unresolvedExplanation,
  absent_assignee: absentAssigneeExplanation,
  override: overrideExplanation,
}

/**
 * The attention item for one appointment, or undefined when nothing needs doing.
 * Only scheduled work can still be recovered; completed and cancelled jobs are records.
 */
export function attentionFor(db: Database, appointment: Appointment): AttentionItem | undefined {
  if (appointment.status !== 'scheduled') return undefined
  const kind = ATTENTION_KIND_BY_STATE[appointmentState(appointment, db)]
  if (!kind) return undefined
  const { customerName, end } = appointmentContext(db, appointment)
  return {
    appointmentId: appointment.id,
    date: appointment.date,
    start: appointment.start,
    kind,
    title: `${customerName} · ${appointment.start}–${end}`,
    explanation: EXPLAIN[kind](db, appointment),
    canFindReplacement: replacementLink(db, appointment) !== undefined,
  }
}

/** One item per appointment, so each issue is counted once. */
export function attentionItems(db: Database): AttentionItem[] {
  return db.appointments
    .flatMap((appointment) => attentionFor(db, appointment) ?? [])
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        KIND_PRIORITY.indexOf(a.kind) - KIND_PRIORITY.indexOf(b.kind) ||
        compareDateTime(a, b),
    )
}
