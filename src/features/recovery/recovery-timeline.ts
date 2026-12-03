import { compareDateTime, toMinutes, type IsoDate } from '@/domain/date-time'
import { appointmentContext } from '@/domain/lookups'
import { employeeName, type Appointment, type Database, type Recovery } from '@/domain/model'
import type { PlanItem, RecoveryPlan } from '@/domain/scheduling/planner'
import { appointmentEndMin } from '@/domain/scheduling/working-time'
import { employeeAbsenceOn } from '@/features/schedule/week-schedule'

/**
 * `existing` jobs are untouched by the recovery and drawn subdued; `proposed`
 * blocks are ghosts of the draft plan, never stored assignments.
 */
export type TimelineBlockKind = 'existing' | 'affected' | 'proposed' | 'proposed_conflict' | 'unresolved'

export type TimelineBlock = {
  appointmentId: string
  startMin: number
  endMin: number
  customerName: string
  kind: TimelineBlockKind
}

export type TimelineRow = {
  employeeId: string
  employeeName: string
  absenceLabel?: string
  blocks: TimelineBlock[]
}

export type RecoveryTimeline = { startMin: number; endMin: number; rows: TimelineRow[] }

const DEFAULT_START_MIN = 7 * 60
const DEFAULT_END_MIN = 18 * 60

function blockKind(
  appointment: Appointment,
  employeeId: string,
  item: PlanItem | undefined,
  absentEmployeeId: string | undefined,
): TimelineBlockKind | undefined {
  const isAssigned = appointment.assignedEmployeeIds.includes(employeeId)
  if (!item) return isAssigned ? 'existing' : undefined
  // A follow-up's job may already be off the absent employee's schedule; it still belongs in their row.
  if (employeeId === absentEmployeeId) return item.kind === 'unresolved' ? 'unresolved' : 'affected'
  if (item.kind !== 'unresolved' && item.employeeId === employeeId) {
    return item.kind === 'override' || item.violations.length > 0 ? 'proposed_conflict' : 'proposed'
  }
  return isAssigned ? 'existing' : undefined
}

export function buildRecoveryTimeline(db: Database, recovery: Recovery, plan: RecoveryPlan, date: IsoDate): RecoveryTimeline {
  const absentEmployeeId = db.absences.find((absence) => absence.id === recovery.absenceId)?.employeeId
  const itemsById = new Map(plan.items.map((item) => [item.appointmentId, item]))
  const dayAppointments = db.appointments
    .filter((appointment) => appointment.date === date && appointment.status !== 'cancelled')
    .sort((a, b) => compareDateTime(a, b) || a.id.localeCompare(b.id))

  const rows = db.employees
    .filter((employee) => employee.employmentStatus === 'active' || employee.id === absentEmployeeId)
    .map((employee): TimelineRow => {
      const blocks: TimelineBlock[] = []
      for (const appointment of dayAppointments) {
        const kind = blockKind(appointment, employee.id, itemsById.get(appointment.id), absentEmployeeId)
        if (!kind) continue
        blocks.push({
          appointmentId: appointment.id,
          startMin: toMinutes(appointment.start),
          endMin: appointmentEndMin(appointment),
          customerName: appointmentContext(db, appointment).customerName,
          kind,
        })
      }
      const absenceLabel = employeeAbsenceOn(db, employee.id, date)?.label
      return { employeeId: employee.id, employeeName: employeeName(employee), ...(absenceLabel ? { absenceLabel } : {}), blocks }
    })

  const allBlocks = rows.flatMap((row) => row.blocks)
  const startMin = Math.min(DEFAULT_START_MIN, ...allBlocks.map((block) => Math.floor(block.startMin / 60) * 60))
  const endMin = Math.max(DEFAULT_END_MIN, ...allBlocks.map((block) => Math.ceil(block.endMin / 60) * 60))
  return { startMin, endMin, rows }
}
