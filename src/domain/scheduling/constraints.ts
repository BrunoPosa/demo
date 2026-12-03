import { daysBetween, formatDuration, fromMinutes, toMinutes, weekdayOf, addDays, type IsoDate } from '../date-time'
import {
  AREA_LABEL,
  PET_LABEL,
  SERVICE_TYPE_LABEL,
  type Absence,
  type Appointment,
  type Database,
  type Employee,
  type PetType,
  type Property,
} from '../model'
import {
  appointmentEndMin,
  effectiveAssignees,
  employeeDayPlan,
  monthWorkMinutes,
  restBetweenDaysMin,
  weekWorkMinutes,
  type AssignmentOverlay,
  type DayPlan,
} from './working-time'

export type HardRule =
  | 'inactive'
  | 'already_assigned'
  | 'absent'
  | 'availability'
  | 'skill'
  | 'pet_allergy'
  | 'overlap'
  | 'travel'
  | 'daily_limit'
  | 'break'
  | 'daily_rest'
  | 'weekly_limit'

export type WarningRule =
  | 'daily_overtime'
  | 'weekly_additional'
  | 'weekly_overtime'
  | 'monthly_hours'
  | 'outside_area'
  | 'pet_aversion'

export type Finding<Rule> = { rule: Rule; message: string }

export type AssignmentCheck = {
  violations: Finding<HardRule>[]
  warnings: Finding<WarningRule>[]
  before: DayPlan
  after: DayPlan
  weekMinutesAfter: number
}

const DAY_NAME_PLURAL = {
  mon: 'Mondays',
  tue: 'Tuesdays',
  wed: 'Wednesdays',
  thu: 'Thursdays',
  fri: 'Fridays',
  sat: 'Saturdays',
  sun: 'Sundays',
} as const

const EPOCH: IsoDate = '2026-01-01'

function epochMinutes(date: IsoDate, minutes: number): number {
  return daysBetween(EPOCH, date) * 24 * 60 + minutes
}

/** An absence with times is one continuous interval, such as Thu 12:00 to Fri 10:00. */
export function absenceOverlaps(
  absence: Pick<Absence, 'status' | 'startDate' | 'startTime' | 'endDate' | 'endTime'>,
  date: IsoDate, startMin: number, endMin: number): boolean {
  if (absence.status === 'cancelled') return false
  const absenceStart = epochMinutes(absence.startDate, absence.startTime ? toMinutes(absence.startTime) : 0)
  const absenceEnd = epochMinutes(absence.endDate, absence.endTime ? toMinutes(absence.endTime) : 24 * 60)
  return epochMinutes(date, startMin) < absenceEnd && absenceStart < epochMinutes(date, endMin)
}

export function absenceDuringAppointment(db: Database, employeeId: string, appointment: Appointment): Absence | undefined {
  return db.absences.find(
    (absence) =>
      absence.employeeId === employeeId &&
      absenceOverlaps(absence, appointment.date, toMinutes(appointment.start), appointmentEndMin(appointment)),
  )
}

export function isAbsentDuring(db: Database, employeeId: string, date: IsoDate, startMin: number, endMin: number): boolean {
  return db.absences.some(
    (absence) => absence.employeeId === employeeId && absenceOverlaps(absence, date, startMin, endMin),
  )
}

export function petPhrase(pets: Property['pets'], type: PetType): string {
  const count = pets.find((pet) => pet.type === type)?.count ?? 0
  return `${count} ${count === 1 ? PET_LABEL[type].one : PET_LABEL[type].many}`
}

function stopLabel(db: Database, stopKind: 'appointment' | 'office_visit', stopId: string): string {
  if (stopKind === 'office_visit') return 'office visit'
  const appointment = db.appointments.find((candidate) => candidate.id === stopId)
  const property = db.properties.find((candidate) => candidate.id === appointment?.propertyId)
  const customer = db.customers.find((candidate) => candidate.id === property?.customerId)
  return customer ? `job at ${customer.name}` : 'another job'
}

/**
 * Checks whether `employee` can take `appointment` on top of the plan in
 * `overlay`. Hard rules filter; warnings only inform. Every rule is evaluated
 * so the supervisor sees all reasons, not just the first.
 */
export function checkAssignment(
  db: Database,
  appointment: Appointment,
  employee: Employee,
  overlay: AssignmentOverlay = new Map(),
): AssignmentCheck {
  const { settings } = db
  const violations: Finding<HardRule>[] = []
  const warnings: Finding<WarningRule>[] = []
  const property = db.properties.find((candidate) => candidate.id === appointment.propertyId)
  const startMin = toMinutes(appointment.start)
  const endMin = appointmentEndMin(appointment)
  const weekday = weekdayOf(appointment.date)
  const currentAssignees = effectiveAssignees(appointment, overlay)

  const afterOverlay = new Map(overlay)
  afterOverlay.set(appointment.id, [...currentAssignees.filter((id) => id !== employee.id), employee.id])
  const before = employeeDayPlan(db, employee, appointment.date, overlay)
  const after = employeeDayPlan(db, employee, appointment.date, afterOverlay)

  if (employee.employmentStatus !== 'active') {
    violations.push({ rule: 'inactive', message: 'Not currently active' })
  }
  if (currentAssignees.includes(employee.id)) {
    violations.push({ rule: 'already_assigned', message: 'Already assigned to this job' })
  }
  if (isAbsentDuring(db, employee.id, appointment.date, startMin, endMin)) {
    violations.push({ rule: 'absent', message: 'Absent at this time' })
  }

  const window = employee.availability[weekday]
  if (!window) {
    violations.push({ rule: 'availability', message: `Not available on ${DAY_NAME_PLURAL[weekday]}` })
  } else if (endMin > toMinutes(window.end)) {
    violations.push({ rule: 'availability', message: `Available only until ${window.end} on ${DAY_NAME_PLURAL[weekday]}` })
  } else if (startMin < toMinutes(window.start)) {
    violations.push({ rule: 'availability', message: `Available only from ${window.start} on ${DAY_NAME_PLURAL[weekday]}` })
  }

  if (!employee.skills.includes(appointment.serviceType)) {
    violations.push({ rule: 'skill', message: `Missing skill: ${SERVICE_TYPE_LABEL[appointment.serviceType]}` })
  }

  const pets = property?.pets ?? []
  for (const pet of pets) {
    if (employee.petAllergies.includes(pet.type)) {
      violations.push({
        rule: 'pet_allergy',
        message: `Allergic to ${PET_LABEL[pet.type].many} (property has ${petPhrase(pets, pet.type)})`,
      })
    }
    if (employee.petAversions.includes(pet.type)) {
      warnings.push({
        rule: 'pet_aversion',
        message: `Prefers to avoid ${PET_LABEL[pet.type].many} (property has ${petPhrase(pets, pet.type)})`,
      })
    }
  }

  const overlapping = after.stops.filter(
    (stop) => stop.id !== appointment.id && stop.startMin < endMin && startMin < stop.endMin,
  )
  for (const stop of overlapping) {
    violations.push({
      rule: 'overlap',
      message: `Overlaps own ${stopLabel(db, stop.kind, stop.id)} ${fromMinutes(stop.startMin)}–${fromMinutes(stop.endMin)}`,
    })
  }
  for (const leg of after.betweenLegs) {
    const touchesNewJob = leg.from.id === appointment.id || leg.to.id === appointment.id
    if (!touchesNewJob || overlapping.length > 0 || leg.idleMin >= 0) continue
    const other = leg.from.id === appointment.id ? leg.to : leg.from
    violations.push({
      rule: 'travel',
      message: `Not enough travel time ${leg.from.id === appointment.id ? 'to' : 'from'} ${AREA_LABEL[other.location]} (needs ${leg.travelMin} min, has ${leg.to.startMin - leg.from.endMin} min)`,
    })
  }

  // Daily totals of an impossible day are meaningless, so only the impossibility is reported.
  const isPhysicallyImpossible = violations.some((finding) => finding.rule === 'overlap' || finding.rule === 'travel')
  if (!isPhysicallyImpossible) {
    if (after.workMinutes > settings.dailyHardLimitMin) {
      violations.push({
        rule: 'daily_limit',
        message: `Day would reach ${formatDuration(after.workMinutes)} of work (limit ${formatDuration(settings.dailyHardLimitMin)})`,
      })
    } else if (after.workMinutes > settings.dailyOvertimeWarningMin) {
      warnings.push({
        rule: 'daily_overtime',
        message: `Overtime: day reaches ${formatDuration(after.workMinutes)}, requires employee consent`,
      })
    }
    if (after.workMinutes > settings.breakRequiredAfterMin && after.longestIdleMin < settings.minBreakMin) {
      violations.push({
        rule: 'break',
        message: `Day of ${formatDuration(after.workMinutes)} with no ${settings.minBreakMin}-min break between locations`,
      })
    }
  }

  for (const firstDate of [addDays(appointment.date, -1), appointment.date]) {
    const restMin = restBetweenDaysMin(db, employee, firstDate, afterOverlay)
    if (restMin !== undefined && restMin < settings.minDailyRestMin) {
      violations.push({
        rule: 'daily_rest',
        message: `Only ${formatDuration(restMin)} of daily rest (minimum ${formatDuration(settings.minDailyRestMin)})`,
      })
    }
  }

  const weekMinutesAfter = weekWorkMinutes(db, employee, appointment.date, afterOverlay)
  const contractMin = employee.contract.weeklyHours * 60
  if (weekMinutesAfter > settings.weeklyHardLimitMin) {
    violations.push({
      rule: 'weekly_limit',
      message: `Week would reach ${formatDuration(weekMinutesAfter)} (limit ${formatDuration(settings.weeklyHardLimitMin)})`,
    })
  } else if (weekMinutesAfter > settings.weeklyOvertimeWarningMin) {
    warnings.push({ rule: 'weekly_overtime', message: `Overtime: week reaches ${formatDuration(weekMinutesAfter)}` })
  } else if (weekMinutesAfter > contractMin) {
    warnings.push({
      rule: 'weekly_additional',
      message: `Additional work: week reaches ${formatDuration(weekMinutesAfter)} (contract ${formatDuration(contractMin)})`,
    })
  }

  if (employee.contract.monthlyHours !== undefined) {
    const monthMin = monthWorkMinutes(db, employee, appointment.date, afterOverlay)
    if (monthMin > employee.contract.monthlyHours * 60) {
      warnings.push({
        rule: 'monthly_hours',
        message: `Seeded December reaches ${formatDuration(monthMin)} (monthly hours ${employee.contract.monthlyHours} h)`,
      })
    }
  }

  if (property && !employee.serviceAreas.includes(property.area)) {
    warnings.push({ rule: 'outside_area', message: `Outside preferred service areas (${AREA_LABEL[property.area]})` })
  }

  return { violations, warnings, before, after, weekMinutesAfter }
}
