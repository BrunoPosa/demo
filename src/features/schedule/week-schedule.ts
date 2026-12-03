import { appointmentState, originalAssignment, type AppointmentState } from '@/domain/appointment-state'
import { compareDateTime, weekDates, type IsoDate } from '@/domain/date-time'
import { appointmentContext } from '@/domain/lookups'
import { ABSENCE_REASON_LABEL, type Absence, type Appointment, type Database, type Employee, type WorkTimeEntry } from '@/domain/model'

export type ScheduleBlock = {
  appointment: Appointment
  state: AppointmentState
  context: ReturnType<typeof appointmentContext>
  originalNames: string[]
}

export type DayAbsence = { label: string; isPartialDay: boolean }

export type ScheduleDay = {
  date: IsoDate
  blocks: ScheduleBlock[]
  officeVisits: WorkTimeEntry[]
  absence?: DayAbsence
}

export type WeekSchedule = {
  dates: IsoDate[]
  rows: { employee: Employee; days: ScheduleDay[] }[]
  unresolvedCountByDate: Record<IsoDate, number>
}

function absenceOnDate(absence: Absence, date: IsoDate): DayAbsence {
  const from = absence.startDate === date ? absence.startTime : undefined
  const until = absence.endDate === date ? absence.endTime : undefined
  const reason = ABSENCE_REASON_LABEL[absence.reason]
  if (from && until) return { label: `${reason} ${from}–${until}`, isPartialDay: true }
  if (from) return { label: `${reason} from ${from}`, isPartialDay: true }
  if (until) return { label: `${reason} until ${until}`, isPartialDay: true }
  return { label: reason, isPartialDay: false }
}

export function employeeAbsenceOn(db: Database, employeeId: string, date: IsoDate): DayAbsence | undefined {
  const absence = db.absences.find(
    (candidate) =>
      candidate.employeeId === employeeId && candidate.status !== 'cancelled' && candidate.startDate <= date && date <= candidate.endDate,
  )
  return absence ? absenceOnDate(absence, date) : undefined
}

/**
 * An appointment sits in each assignee's row; an unresolved one also stays in
 * the row of the employee it was taken from, so it never silently disappears.
 */
function rowEmployeeIdsFor(db: Database, block: ScheduleBlock): string[] {
  const { assignedEmployeeIds } = block.appointment
  if (block.state !== 'unresolved') return assignedEmployeeIds
  return [...new Set([...assignedEmployeeIds, ...originalAssignment(db, block.appointment.id).rowEmployeeIds])]
}

export function buildWeekSchedule(db: Database, weekStart: IsoDate): WeekSchedule {
  const dates = weekDates(weekStart)
  const blocks: ScheduleBlock[] = db.appointments
    .filter((appointment) => appointment.status !== 'cancelled' && dates.includes(appointment.date))
    .sort((a, b) => compareDateTime(a, b) || a.id.localeCompare(b.id))
    .map((appointment) => ({
      appointment,
      state: appointmentState(appointment, db),
      context: appointmentContext(db, appointment),
      originalNames: originalAssignment(db, appointment.id).originalNames,
    }))
  const rowEmployeeIds = new Map(blocks.map((block) => [block, rowEmployeeIdsFor(db, block)]))

  const rows = db.employees.map((employee) => ({
    employee,
    days: dates.map((date): ScheduleDay => {
      const absence = employeeAbsenceOn(db, employee.id, date)
      return {
        date,
        blocks: blocks.filter((block) => block.appointment.date === date && rowEmployeeIds.get(block)?.includes(employee.id)),
        officeVisits: db.workTimeEntries
          .filter((entry) => entry.employeeId === employee.id && entry.date === date && entry.status !== 'cancelled')
          .sort((a, b) => compareDateTime(a, b)),
        ...(absence ? { absence } : {}),
      }
    }),
  }))

  const unresolvedCountByDate: Record<IsoDate, number> = {}
  for (const date of dates) {
    unresolvedCountByDate[date] = blocks.filter((block) => block.appointment.date === date && block.state === 'unresolved').length
  }

  return { dates, rows, unresolvedCountByDate }
}
