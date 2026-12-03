import { toMinutes } from './date-time'
import type { Appointment, Database, ScheduleChange } from './model'
import { isAbsentDuring } from './scheduling/constraints'
import { appointmentEndMin } from './scheduling/working-time'

/**
 * `proposed` is never returned here: it marks the dashed ghost blocks Recovery
 * draws for a draft plan, which are not stored appointments.
 */
export type AppointmentState = 'assigned' | 'proposed' | 'unresolved' | 'reassigned' | 'conflict' | 'override'

export function approvedChangesFor(db: Database, appointmentId: string): ScheduleChange[] {
  return db.scheduleChanges.filter((change) => change.appointmentId === appointmentId && change.status === 'approved')
}

/**
 * The single source of display state. Precedence: understaffed beats everything
 * (nobody is coming), then an absent assignee (a live problem), then an
 * approved override, then an approved reassignment.
 */
export function appointmentState(appointment: Appointment, db: Database): AppointmentState {
  if (appointment.assignedEmployeeIds.length < appointment.requiredStaff) return 'unresolved'
  const startMin = toMinutes(appointment.start)
  const endMin = appointmentEndMin(appointment)
  if (appointment.assignedEmployeeIds.some((id) => isAbsentDuring(db, id, appointment.date, startMin, endMin))) {
    return 'conflict'
  }
  const changes = approvedChangesFor(db, appointment.id)
  const latest = changes.at(-1)
  if (latest?.override) return 'override'
  if (changes.some((change) => change.decision !== 'unresolved')) return 'reassigned'
  return 'assigned'
}

function removedEmployeeIds(change: ScheduleChange): string[] {
  return change.originalEmployeeIds.filter((id) => !change.newEmployeeIds.includes(id))
}

/**
 * "Originally assigned to X" uses the earliest approved change. Unresolved
 * blocks sit in the row of the employee most recently removed; a follow-up
 * that removes nobody must not leave the block without a row.
 */
export function originalAssignment(db: Database, appointmentId: string) {
  const changes = approvedChangesFor(db, appointmentId)
  const latestRemoval = changes.findLast((change) => removedEmployeeIds(change).length > 0)
  return {
    originalNames: changes[0]?.snapshot.originalNames ?? [],
    rowEmployeeIds: latestRemoval ? removedEmployeeIds(latestRemoval) : [],
  }
}
