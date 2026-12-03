import { addDays, toMinutes, weekDates, startOfWeek, type IsoDate } from '../date-time'
import type { Appointment, Database, Employee, Location, Settings } from '../model'
import { travelMinutes } from './travel'

export type DayStop = {
  kind: 'appointment' | 'office_visit'
  id: string
  location: Location
  startMin: number
  endMin: number
}

export type BetweenLeg = { from: DayStop; to: DayStop; travelMin: number; idleMin: number }

export type DayPlan = {
  stops: DayStop[]
  betweenLegs: BetweenLeg[]
  commuteMin: number
  /** Cleaning, travel between work locations and office visits. Excludes the two commute legs. */
  workMinutes: number
  /** First work start to last work end, lunch included; a scoring definition only. */
  workdaySpanMin: number
  longestIdleMin: number
  lunchBreak?: { startMin: number; endMin: number }
}

/** Assignment overrides keyed by appointment ID: a draft plan's view of who does what. */
export type AssignmentOverlay = ReadonlyMap<string, readonly string[]>

export function effectiveAssignees(appointment: Appointment, overlay: AssignmentOverlay): readonly string[] {
  return overlay.get(appointment.id) ?? appointment.assignedEmployeeIds
}

export function appointmentEndMin(appointment: Pick<Appointment, 'start' | 'durationMin'>): number {
  return toMinutes(appointment.start) + appointment.durationMin
}

export function dayStops(db: Database, employeeId: string, date: IsoDate, overlay: AssignmentOverlay): DayStop[] {
  const propertyArea = new Map(db.properties.map((property) => [property.id, property.area]))
  const appointmentStops: DayStop[] = db.appointments
    .filter(
      (appointment) =>
        appointment.date === date &&
        appointment.status !== 'cancelled' &&
        effectiveAssignees(appointment, overlay).includes(employeeId),
    )
    .flatMap((appointment) => {
      const location = propertyArea.get(appointment.propertyId)
      if (!location) return []
      return [
        {
          kind: 'appointment' as const,
          id: appointment.id,
          location,
          startMin: toMinutes(appointment.start),
          endMin: appointmentEndMin(appointment),
        },
      ]
    })
  const officeStops: DayStop[] = db.workTimeEntries
    .filter((entry) => entry.employeeId === employeeId && entry.date === date && entry.status !== 'cancelled')
    .map((entry) => ({
      kind: 'office_visit',
      id: entry.id,
      location: 'pitajanmaki-office',
      startMin: toMinutes(entry.start),
      endMin: toMinutes(entry.end),
    }))
  return [...appointmentStops, ...officeStops].sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin)
}

export function planDay(stops: DayStop[], homeArea: Location, settings: Settings): DayPlan {
  if (stops.length === 0) {
    return { stops, betweenLegs: [], commuteMin: 0, workMinutes: 0, workdaySpanMin: 0, longestIdleMin: 0 }
  }
  const betweenLegs = stops.slice(1).map((to, index) => {
    const from = stops[index]
    const travelMin = travelMinutes(from.location, to.location)
    return { from, to, travelMin, idleMin: to.startMin - from.endMin - travelMin }
  })
  const first = stops[0]
  const last = stops[stops.length - 1]
  const stopMinutes = stops.reduce((total, stop) => total + stop.endMin - stop.startMin, 0)
  const betweenTravelMin = betweenLegs.reduce((total, leg) => total + leg.travelMin, 0)
  const workMinutes = stopMinutes + betweenTravelMin
  const longestIdleMin = Math.max(0, ...betweenLegs.map((leg) => leg.idleMin))

  const breakLeg =
    workMinutes > settings.breakRequiredAfterMin
      ? betweenLegs.find((leg) => leg.idleMin >= settings.minBreakMin)
      : undefined
  const lunchStart = breakLeg ? breakLeg.from.endMin + breakLeg.travelMin : undefined

  return {
    stops,
    betweenLegs,
    commuteMin: travelMinutes(homeArea, first.location) + travelMinutes(last.location, homeArea),
    workMinutes,
    workdaySpanMin: Math.max(...stops.map((stop) => stop.endMin)) - first.startMin,
    longestIdleMin,
    ...(lunchStart === undefined ? {} : { lunchBreak: { startMin: lunchStart, endMin: lunchStart + settings.minBreakMin } }),
  }
}

export function employeeDayPlan(
  db: Database,
  employee: Employee,
  date: IsoDate,
  overlay: AssignmentOverlay = new Map(),
): DayPlan {
  return planDay(dayStops(db, employee.id, date, overlay), employee.homeArea, db.settings)
}

export function weekWorkMinutes(db: Database, employee: Employee, date: IsoDate, overlay: AssignmentOverlay): number {
  return weekDates(startOfWeek(date)).reduce(
    (total, day) => total + employeeDayPlan(db, employee, day, overlay).workMinutes,
    0,
  )
}

/** Sums the month's days that exist in the data; the demo only seeds part of December. */
export function monthWorkMinutes(db: Database, employee: Employee, date: IsoDate, overlay: AssignmentOverlay): number {
  const month = date.slice(0, 7)
  const days = new Set(
    [...db.appointments.map((appointment) => appointment.date), ...db.workTimeEntries.map((entry) => entry.date)].filter(
      (day) => day.startsWith(month),
    ),
  )
  return [...days].reduce((total, day) => total + employeeDayPlan(db, employee, day, overlay).workMinutes, 0)
}

/** Rest between the last work of one day and the first of the next, or undefined if either day is empty. */
export function restBetweenDaysMin(
  db: Database,
  employee: Employee,
  firstDate: IsoDate,
  overlay: AssignmentOverlay,
): number | undefined {
  const firstDay = employeeDayPlan(db, employee, firstDate, overlay).stops
  const nextDay = employeeDayPlan(db, employee, addDays(firstDate, 1), overlay).stops
  if (firstDay.length === 0 || nextDay.length === 0) return undefined
  return 24 * 60 - Math.max(...firstDay.map((stop) => stop.endMin)) + nextDay[0].startMin
}
