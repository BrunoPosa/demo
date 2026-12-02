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

/** "Originally assigned to X" uses the earliest approved change; unresolved blocks sit in the latest removed employee's row. */
export function originalAssignment(db: Database, appointmentId: string) {
  const changes = approvedChangesFor(db, appointmentId)
  const earliest = changes[0]
  const latest = changes.at(-1)
  return {
    originalNames: earliest?.snapshot.originalNames ?? [],
    rowEmployeeIds: latest ? latest.originalEmployeeIds.filter((id) => !latest.newEmployeeIds.includes(id)) : [],
  }
}
