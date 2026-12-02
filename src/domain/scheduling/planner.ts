import { compareDateTime } from '../date-time'
import { SERVICE_TYPE_LABEL, type Appointment, type Database, type RecoveryDecision } from '../model'
import { checkAssignment, type Finding, type HardRule, type WarningRule } from './constraints'
import { scoreCandidate, type CandidateScore } from './scoring'
import { effectiveAssignees, type AssignmentOverlay } from './working-time'

export const TOP_CANDIDATE_COUNT = 3

export type RankedCandidate = {
  employeeId: string
  score: CandidateScore
  warnings: Finding<WarningRule>[]
}

export type InfeasibleCandidate = { employeeId: string; violations: Finding<HardRule>[] }

export type AppointmentCandidates = {
  appointmentId: string
  /** Every feasible candidate, best first; the UI shows the first three. */
  ranked: RankedCandidate[]
  infeasible: InfeasibleCandidate[]
}

export type PlanItem =
  | {
      kind: 'assigned'
      appointmentId: string
      employeeId: string
      decision: 'recommended' | 'substituted'
      score?: CandidateScore
      warnings: Finding<WarningRule>[]
      /** Non-empty when a supervisor's pick no longer fits the combined plan. */
      violations: Finding<HardRule>[]
    }
  | { kind: 'override'; appointmentId: string; employeeId: string; reason: string; violations: Finding<HardRule>[] }
  | { kind: 'unresolved'; appointmentId: string; isSupervisorChoice: boolean; reason: string }

export type RecoveryPlan = {
  candidates: AppointmentCandidates[]
  items: PlanItem[]
  overlay: AssignmentOverlay
}

/** Removes the absent employee's seat from each affected appointment; other seats stay. */
export function vacatedOverlay(db: Database, appointmentIds: string[], absentEmployeeId: string): Map<string, string[]> {
  return new Map(
    db.appointments
      .filter((appointment) => appointmentIds.includes(appointment.id))
      .map((appointment) => [appointment.id, appointment.assignedEmployeeIds.filter((id) => id !== absentEmployeeId)]),
  )
}

export function rankCandidates(
  db: Database,
  appointment: Appointment,
  overlay: AssignmentOverlay,
  excludedEmployeeIds: readonly string[],
): AppointmentCandidates {
  const ranked: RankedCandidate[] = []
  const infeasible: InfeasibleCandidate[] = []
  const familiarityOf = (candidate: RankedCandidate) =>
    candidate.score.factors.find((factor) => factor.key === 'familiarity')?.raw ?? 0
  for (const employee of db.employees) {
    if (excludedEmployeeIds.includes(employee.id) || effectiveAssignees(appointment, overlay).includes(employee.id)) continue
    const check = checkAssignment(db, appointment, employee, overlay)
    if (check.violations.length > 0) {
      infeasible.push({ employeeId: employee.id, violations: check.violations })
    } else {
      ranked.push({ employeeId: employee.id, score: scoreCandidate(db, appointment, employee, check), warnings: check.warnings })
    }
  }
  ranked.sort(
    (a, b) =>
      b.score.total - a.score.total ||
      familiarityOf(b) - familiarityOf(a) ||
      a.employeeId.localeCompare(b.employeeId),
  )
  return { appointmentId: appointment.id, ranked, infeasible }
}

function withSeat(overlay: Map<string, string[]>, appointment: Appointment, employeeId: string) {
  overlay.set(appointment.id, [...effectiveAssignees(appointment, overlay), employeeId])
}

function noReplacementReason(appointment: Appointment, candidates: AppointmentCandidates): string {
  if (candidates.ranked.length > 0) {
    return 'Every suitable cleaner is already needed for an earlier job in this recovery'
  }
  const ruleCounts = new Map<HardRule, number>()
  for (const candidate of candidates.infeasible) {
    const rule = candidate.violations[0].rule
    ruleCounts.set(rule, (ruleCounts.get(rule) ?? 0) + 1)
  }
  const phrase: Partial<Record<HardRule, string>> = {
    skill: `missing ${SERVICE_TYPE_LABEL[appointment.serviceType].toLowerCase()} skill`,
    overlap: 'already booked at that time',
    travel: 'cannot travel there in time',
    availability: 'not available at that time',
    absent: 'absent',
    pet_allergy: 'pet allergy',
  }
  const parts = [...ruleCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([rule, count]) => `${count} ${phrase[rule] ?? 'outside working-time limits'}`)
  return `No feasible replacement: ${parts.join(', ')}`
}

/**
 * Builds the combined recovery plan. Supervisor choices are fixed first; the
 * remaining appointments are filled greedily in start-time order from their
 * top three. Every assignment is then rechecked against the finished plan, so a
 * change anywhere surfaces conflicts everywhere. Existing appointments never move.
 */
export function planRecovery(
  db: Database,
  appointmentIds: string[],
  absentEmployeeId: string,
  decisions: Readonly<Record<string, RecoveryDecision>>,
): RecoveryPlan {
  const appointments = db.appointments
    .filter((appointment) => appointmentIds.includes(appointment.id))
    .sort((a, b) => compareDateTime(a, b) || a.id.localeCompare(b.id))
  const baseOverlay = vacatedOverlay(db, appointmentIds, absentEmployeeId)
  const candidates = appointments.map((appointment) => rankCandidates(db, appointment, baseOverlay, [absentEmployeeId]))
  const candidatesById = new Map(candidates.map((entry) => [entry.appointmentId, entry]))

  const overlay = new Map(baseOverlay)
  for (const appointment of appointments) {
    const decision = decisions[appointment.id]
    if (decision && decision.kind !== 'unresolved') withSeat(overlay, appointment, decision.employeeId)
  }

  const greedyPicks = new Map<string, RankedCandidate>()
  for (const appointment of appointments) {
    if (decisions[appointment.id]) continue
    const ranked = candidatesById.get(appointment.id)?.ranked ?? []
    const pick = ranked.slice(0, TOP_CANDIDATE_COUNT).find((candidate) => {
      const employee = db.employees.find((entry) => entry.id === candidate.employeeId)
      return employee !== undefined && checkAssignment(db, appointment, employee, overlay).violations.length === 0
    })
    if (pick) {
      greedyPicks.set(appointment.id, pick)
      withSeat(overlay, appointment, pick.employeeId)
    }
  }

  const items: PlanItem[] = appointments.map((appointment) => {
    const decision = decisions[appointment.id]
    const assignmentId = decision && decision.kind !== 'unresolved' ? decision.employeeId : greedyPicks.get(appointment.id)?.employeeId
    if (decision?.kind === 'unresolved' || assignmentId === undefined) {
      return {
        kind: 'unresolved',
        appointmentId: appointment.id,
        isSupervisorChoice: decision?.kind === 'unresolved',
        reason:
          decision?.kind === 'unresolved'
            ? 'Left unresolved by the supervisor'
            : noReplacementReason(appointment, candidatesById.get(appointment.id) ?? { appointmentId: appointment.id, ranked: [], infeasible: [] }),
      }
    }
    const employee = db.employees.find((entry) => entry.id === assignmentId)
    const othersOverlay = new Map(overlay)
    othersOverlay.set(appointment.id, effectiveAssignees(appointment, overlay).filter((id) => id !== assignmentId))
    const recheck = employee ? checkAssignment(db, appointment, employee, othersOverlay) : undefined
    const violations = recheck?.violations ?? [{ rule: 'inactive' as const, message: 'Employee no longer exists' }]
    if (decision?.kind === 'override') {
      return { kind: 'override', appointmentId: appointment.id, employeeId: assignmentId, reason: decision.reason, violations }
    }
    const ranked = candidatesById.get(appointment.id)?.ranked.find((candidate) => candidate.employeeId === assignmentId)
    return {
      kind: 'assigned',
      appointmentId: appointment.id,
      employeeId: assignmentId,
      decision: decision ? 'substituted' : 'recommended',
      score: ranked?.score,
      warnings: recheck?.warnings ?? [],
      violations,
    }
  })

  return { candidates, items, overlay }
}
