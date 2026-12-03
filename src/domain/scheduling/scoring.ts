import { formatDuration, formatShortDate, toMinutes, weekdayOf } from '../date-time'
import type { Appointment, Database, Employee, ScoringWeights } from '../model'
import type { AssignmentCheck } from './constraints'
import { travelMinutes } from './travel'

export type FactorKey = keyof ScoringWeights

export type FactorScore = {
  key: FactorKey
  label: string
  raw: number
  weight: number
  points: number
  explanation: string
}

export type CandidateScore = { total: number; factors: FactorScore[] }

const FACTOR_KEYS: FactorKey[] = ['familiarity', 'disruption', 'travel', 'capacity', 'preference']

export const FACTOR_LABEL: Record<FactorKey, string> = {
  familiarity: 'Familiarity',
  disruption: 'Disruption',
  travel: 'Travel',
  capacity: 'Capacity',
  preference: 'Preference / workload',
}

export function familiarity(db: Database, appointment: Appointment, employeeId: string): { raw: number; explanation: string } {
  const agreements = db.agreements.filter(
    (agreement) => agreement.propertyId === appointment.propertyId && agreement.status === 'active',
  )
  if (agreements.some((agreement) => agreement.regularEmployeeIds.includes(employeeId))) {
    return { raw: 100, explanation: 'One of the customer’s regular cleaners' }
  }
  if (agreements.some((agreement) => agreement.substituteEmployeeIds.includes(employeeId))) {
    return { raw: 100, explanation: 'The customer’s preferred substitute' }
  }
  const priorVisitDates = db.appointments
    .filter(
      (visit) =>
        visit.propertyId === appointment.propertyId &&
        visit.date < appointment.date &&
        visit.status !== 'cancelled' &&
        visit.assignedEmployeeIds.includes(employeeId),
    )
    .map((visit) => visit.date)
    .sort()
  if (priorVisitDates.length >= 2) {
    return { raw: 70, explanation: `Visited ${priorVisitDates.length} times (latest ${formatShortDate(priorVisitDates[priorVisitDates.length - 1])})` }
  }
  const knowsProperty = db.employees.find((employee) => employee.id === employeeId)?.familiarPropertyIds.includes(appointment.propertyId)
  if (knowsProperty) return { raw: 70, explanation: 'Knows this property from earlier work' }
  if (priorVisitDates.length === 1) return { raw: 40, explanation: `Visited once (${formatShortDate(priorVisitDates[0])})` }
  return { raw: 0, explanation: 'Has not visited this property' }
}

function slackScore(slackMin: number): number {
  if (slackMin >= 60) return 100
  if (slackMin >= 30) return 70
  if (slackMin >= 10) return 40
  return 10
}

/** Scores a candidate whose hard constraints already passed (see checkAssignment). */
export function scoreCandidate(
  db: Database,
  appointment: Appointment,
  employee: Employee,
  check: AssignmentCheck,
): CandidateScore {
  const { settings } = db
  const { after, before, weekMinutesAfter } = check
  const index = after.stops.findIndex((stop) => stop.id === appointment.id)
  const inserted = after.stops[index]
  const previous = after.stops[index - 1]
  const next = after.stops[index + 1]
  const window = employee.availability[weekdayOf(appointment.date)]
  const property = db.properties.find((candidate) => candidate.id === appointment.propertyId)

  const familiarityResult = familiarity(db, appointment, employee.id)

  const slackBefore = previous
    ? inserted.startMin - previous.endMin - travelMinutes(previous.location, inserted.location)
    : inserted.startMin - (window ? toMinutes(window.start) : inserted.startMin)
  const slackAfter = next
    ? next.startMin - inserted.endMin - travelMinutes(inserted.location, next.location)
    : (window ? toMinutes(window.end) : inserted.endMin) - inserted.endMin
  const smallestSlack = Math.min(slackBefore, slackAfter)
  const customerJobsAfter = after.stops.filter((stop) => stop.kind === 'appointment').length
  const isCrowdedLongDay = customerJobsAfter >= 3 && after.workdaySpanMin > 6 * 60
  const disruptionRaw = Math.max(0, slackScore(smallestSlack) - (isCrowdedLongDay ? 20 : 0))
  const disruptionExplanation =
    (previous || next ? `Smallest gap next to the job: ${smallestSlack} min` : `Free day; ${smallestSlack} min to the edge of availability`) +
    (isCrowdedLongDay ? `; −20 for ${customerJobsAfter} jobs over a ${formatDuration(after.workdaySpanMin)} day` : '')

  const home = employee.homeArea
  const previousLocation = previous?.location ?? home
  const nextLocation = next?.location ?? home
  // With no other stops the employee would otherwise stay home, so there is no trip between neighbouring stops to save.
  const replacedTripMin = before.stops.length === 0 ? 0 : travelMinutes(previousLocation, nextLocation)
  const additionalTravelMin =
    travelMinutes(previousLocation, inserted.location) + travelMinutes(inserted.location, nextLocation) - replacedTripMin
  const travelRaw = Math.max(0, 100 * (1 - additionalTravelMin / settings.travelScoreZeroAtMin))

  const capacityRaw = after.workMinutes <= settings.dailyOvertimeWarningMin ? 100 : 30

  const contractMin = employee.contract.weeklyHours * 60
  const workloadRaw = weekMinutesAfter > settings.weeklyOvertimeWarningMin ? 0 : weekMinutesAfter > contractMin ? 50 : 100
  const isOutsideArea = property !== undefined && !employee.serviceAreas.includes(property.area)
  const hasAversion = (property?.pets ?? []).some((pet) => employee.petAversions.includes(pet.type))
  const preferenceUnfloored = workloadRaw - (isOutsideArea ? 30 : 0) - (hasAversion ? 20 : 0)
  // The brief keeps factors in 0–100, so stacked penalties floor at 0 instead of going negative.
  const preferenceRaw = Math.max(0, preferenceUnfloored)
  const preferenceParts = [
    `Week ${formatDuration(weekMinutesAfter)} of ${employee.contract.weeklyHours} h contract`,
    ...(isOutsideArea ? ['−30 outside preferred areas'] : []),
    ...(hasAversion ? ['−20 pet aversion'] : []),
    ...(preferenceUnfloored < 0 ? ['floored at 0'] : []),
  ]

  const raws: Record<FactorKey, { raw: number; explanation: string }> = {
    familiarity: familiarityResult,
    disruption: { raw: disruptionRaw, explanation: disruptionExplanation },
    travel: {
      raw: travelRaw,
      explanation: `${additionalTravelMin} min additional travel`,
    },
    capacity: {
      raw: capacityRaw,
      explanation: `Day totals ${formatDuration(after.workMinutes)} of work`,
    },
    preference: { raw: preferenceRaw, explanation: preferenceParts.join('; ') },
  }

  const factors = FACTOR_KEYS.map((key) => {
    const weight = settings.weights[key]
    return {
      key,
      label: FACTOR_LABEL[key],
      raw: raws[key].raw,
      weight,
      points: (raws[key].raw * weight) / 100,
      explanation: raws[key].explanation,
    }
  })
  return { total: factors.reduce((sum, factor) => sum + factor.points, 0), factors }
}
