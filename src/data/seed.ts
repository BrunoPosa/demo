import { addDays, daysBetween, weekdayOf, type ClockTime, type IsoDate, type Weekday } from '@/domain/date-time'
import {
  SCHEMA_VERSION,
  type Absence,
  type AbsenceReason,
  type Appointment,
  type Customer,
  type Database,
  type Employee,
  type Property,
  type RecurringAgreement,
  type ServiceArea,
  type Settings,
  type TimeWindow,
  type WorkTimeEntry,
} from '@/domain/model'

export const SUPERVISOR_NAME = 'Sari Mäkinen'
export const CUSTOMER_SERVICE_PHONE = '+358 9 000 0000 (fictional demo number)'

export const DEMO_WEEK_START: IsoDate = '2026-12-07'
export const SEEDED_WEEK_STARTS: IsoDate[] = ['2026-11-30', '2026-12-07', '2026-12-14']
/** The demo clock is anchored inside the demo week, not the real date. */
export const DEMO_NOW = '2026-12-07T07:30:00+02:00'

const SEEDED_AT = '2026-11-01T09:00:00+02:00'
const PREVIOUS_WEEK_END: IsoDate = '2026-12-06'

export const DEFAULT_SETTINGS: Settings = {
  dailyHardLimitMin: 9 * 60,
  dailyOvertimeWarningMin: 8 * 60,
  breakRequiredAfterMin: 6 * 60,
  minBreakMin: 30,
  minDailyRestMin: 11 * 60,
  weeklyOvertimeWarningMin: 40 * 60,
  weeklyHardLimitMin: 45 * 60,
  travelScoreZeroAtMin: 60,
  weights: { familiarity: 30, disruption: 25, travel: 20, capacity: 15, preference: 10 },
}

export type DemoScenario = {
  id: 'anna-thursday' | 'wednesday-window' | 'anna-next-thursday'
  label: string
  description: string
  absence: {
    employeeId: string
    startDate: IsoDate
    endDate: IsoDate
    reason: AbsenceReason
  }
}

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: 'anna-thursday',
    label: 'Anna is sick on Thursday',
    description: 'Two appointments, split between two replacements',
    absence: { employeeId: 'E-01', startDate: '2026-12-10', endDate: '2026-12-10', reason: 'sick_leave' },
  },
  {
    id: 'wednesday-window',
    label: 'Ville is sick on Wednesday',
    description: 'A window-cleaning job with no feasible replacement',
    absence: { employeeId: 'E-07', startDate: '2026-12-09', endDate: '2026-12-09', reason: 'sick_leave' },
  },
  {
    id: 'anna-next-thursday',
    label: 'Anna is sick next Thursday',
    description: 'Kaisa can take either job but not both: choosing her twice leaves no lunch break',
    absence: { employeeId: 'E-01', startDate: '2026-12-17', endDate: '2026-12-17', reason: 'sick_leave' },
  },
]

const H: ServiceArea = 'helsinki-keskusta'
const E: ServiceArea = 'espoo-tapiola'
const V: ServiceArea = 'vantaa-tikkurila'

function weekdays(days: Weekday[], window: TimeWindow): Partial<Record<Weekday, TimeWindow>> {
  return Object.fromEntries(days.map((day) => [day, window]))
}

const MON_FRI: Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri']

function employee(
  fields: Omit<Employee, 'email' | 'employmentStatus' | 'petAllergies' | 'petAversions' | 'familiarPropertyIds'> &
    Partial<Pick<Employee, 'petAllergies' | 'petAversions' | 'familiarPropertyIds'>>,
): Employee {
  return {
    employmentStatus: 'active',
    petAllergies: [],
    petAversions: [],
    familiarPropertyIds: [],
    email: `${fields.firstName}.${fields.lastName}@example.com`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, ''),
    ...fields,
  }
}

const EMPLOYEES: Employee[] = [
  employee({
    id: 'E-01',
    firstName: 'Anna',
    lastName: 'Virtanen',
    phone: '+358 40 000 0101',
    homeArea: E,
    serviceAreas: [E, H],
    skills: ['regular_home', 'deep'],
    hasCar: true,
    availability: weekdays(MON_FRI, { start: '08:00', end: '17:00' }),
    contract: { type: 'part_time', weeklyHours: 30, arrangement: 'fixed_weekly', validFrom: '2024-03-01' },
  }),
  employee({
    id: 'E-02',
    firstName: 'Mika',
    lastName: 'Korhonen',
    phone: '+358 40 000 0102',
    homeArea: E,
    serviceAreas: [E],
    skills: ['regular_home', 'deep', 'move_out'],
    hasCar: true,
    availability: weekdays(MON_FRI, { start: '08:00', end: '17:00' }),
    familiarPropertyIds: ['P-01'],
    notes: 'Experienced; knows several of Anna’s Espoo customers.',
    contract: { type: 'full_time', weeklyHours: 37.5, arrangement: 'fixed_weekly', validFrom: '2019-08-15' },
  }),
  employee({
    id: 'E-03',
    firstName: 'Sofia',
    lastName: 'Nieminen',
    phone: '+358 40 000 0103',
    homeArea: H,
    serviceAreas: [H],
    skills: ['regular_home', 'deep', 'office'],
    hasCar: false,
    availability: weekdays(MON_FRI, { start: '07:00', end: '17:00' }),
    contract: { type: 'part_time', weeklyHours: 30, arrangement: 'fixed_weekly', validFrom: '2022-01-10' },
  }),
  employee({
    id: 'E-04',
    firstName: 'Laura',
    lastName: 'Mäkelä',
    phone: '+358 40 000 0104',
    homeArea: H,
    serviceAreas: [H],
    skills: ['regular_home'],
    hasCar: false,
    availability: {
      ...weekdays(['mon', 'tue', 'wed', 'fri'], { start: '08:00', end: '16:00' }),
      thu: { start: '08:00', end: '13:00' },
    },
    notes: 'Picks up her child on Thursdays.',
    contract: {
      type: 'part_time',
      weeklyHours: 25,
      monthlyHours: 100,
      arrangement: 'fixed_weekly',
      validFrom: '2023-05-02',
    },
  }),
  employee({
    id: 'E-05',
    firstName: 'Juha',
    lastName: 'Laine',
    phone: '+358 40 000 0105',
    homeArea: E,
    serviceAreas: [E, H],
    skills: ['regular_home', 'deep', 'move_out'],
    hasCar: true,
    availability: weekdays(MON_FRI, { start: '08:00', end: '17:00' }),
    contract: { type: 'full_time', weeklyHours: 37.5, arrangement: 'fixed_weekly', validFrom: '2020-02-03' },
  }),
  employee({
    id: 'E-06',
    firstName: 'Elina',
    lastName: 'Heikkinen',
    phone: '+358 40 000 0106',
    homeArea: E,
    serviceAreas: [E],
    skills: ['regular_home', 'deep'],
    petAllergies: ['cat'],
    hasCar: true,
    availability: weekdays(MON_FRI, { start: '08:00', end: '17:00' }),
    contract: { type: 'part_time', weeklyHours: 30, arrangement: 'fixed_weekly', validFrom: '2021-09-01' },
  }),
  employee({
    id: 'E-07',
    firstName: 'Ville',
    lastName: 'Lindholm',
    phone: '+358 40 000 0107',
    homeArea: V,
    serviceAreas: [V, H],
    skills: ['regular_home', 'window'],
    hasCar: true,
    availability: weekdays(MON_FRI, { start: '08:00', end: '17:00' }),
    contract: { type: 'full_time', weeklyHours: 37.5, arrangement: 'fixed_weekly', validFrom: '2018-04-16' },
  }),
  employee({
    id: 'E-08',
    firstName: 'Timo',
    lastName: 'Salonen',
    phone: '+358 40 000 0108',
    homeArea: V,
    serviceAreas: [V],
    skills: ['regular_home', 'deep', 'window', 'move_out'],
    hasCar: true,
    availability: weekdays(['mon', 'tue', 'wed', 'fri'], { start: '08:00', end: '17:00' }),
    notes: 'Studies on Thursdays.',
    contract: { type: 'part_time', weeklyHours: 30, arrangement: 'fixed_weekly', validFrom: '2024-08-12' },
  }),
  employee({
    id: 'E-09',
    firstName: 'Aino',
    lastName: 'Koskinen',
    phone: '+358 40 000 0109',
    homeArea: H,
    serviceAreas: [H, E],
    skills: ['regular_home', 'office'],
    hasCar: false,
    availability: weekdays(MON_FRI, { start: '06:00', end: '16:00' }),
    contract: {
      type: 'full_time',
      weeklyHours: 37.5,
      monthlyHours: 160,
      arrangement: 'average_weekly',
      referencePeriodWeeks: 3,
      validFrom: '2017-11-20',
    },
  }),
  employee({
    id: 'E-10',
    firstName: 'Kaisa',
    lastName: 'Järvinen',
    phone: '+358 40 000 0110',
    homeArea: V,
    serviceAreas: [V],
    skills: ['regular_home', 'deep', 'move_out', 'spring'],
    petAversions: ['dog'],
    hasCar: false,
    availability: weekdays(MON_FRI, { start: '08:00', end: '16:00' }),
    notes: 'Prefers homes without large dogs.',
    contract: { type: 'part_time', weeklyHours: 25, arrangement: 'fixed_weekly', validFrom: '2025-01-07' },
  }),
]

type CustomerSeed = {
  name: string
  hasNoContactDetails?: true
  property: Omit<Property, 'id' | 'customerId' | 'status' | 'pets'> & Partial<Pick<Property, 'pets'>>
}

const CUSTOMER_SEEDS: CustomerSeed[] = [
  {
    name: 'Eeva Lehtonen',
    property: { label: 'Home', street: 'Kaskenkaatajantie 7 B 12', postalCode: '02100', city: 'Espoo', area: E, propertyType: 'apartment', sizeM2: 74, bedrooms: 2, bathrooms: 1 },
  },
  {
    name: 'Matti Hiltunen',
    property: { label: 'Home', street: 'Kirkkoveneentie 3', postalCode: '02100', city: 'Espoo', area: E, propertyType: 'detached_house', sizeM2: 142, bedrooms: 4, bathrooms: 2, pets: [{ type: 'dog', count: 1 }] },
  },
  {
    name: 'Riitta Kallio',
    property: { label: 'Home', street: 'Ratakatu 14 A 6', postalCode: '00120', city: 'Helsinki', area: H, propertyType: 'apartment', sizeM2: 58, bedrooms: 1, bathrooms: 1 },
  },
  {
    name: 'Pekka Aaltonen',
    property: { label: 'Home', street: 'Otsonkallio 5 C 21', postalCode: '02100', city: 'Espoo', area: E, propertyType: 'apartment', sizeM2: 66, bedrooms: 2, bathrooms: 1 },
  },
  {
    name: 'Hannele Rantanen',
    property: { label: 'Home', street: 'Mäntyviita 9', postalCode: '02110', city: 'Espoo', area: E, propertyType: 'terraced_house', sizeM2: 104, bedrooms: 3, bathrooms: 2, pets: [{ type: 'cat', count: 2 }], accessNotes: 'Key box by the door; code given by phone.' },
  },
  {
    name: 'Olli Saarinen',
    property: { label: 'Home', street: 'Fredrikinkatu 41 B 18', postalCode: '00120', city: 'Helsinki', area: H, propertyType: 'apartment', sizeM2: 82, bedrooms: 2, bathrooms: 1, notes: 'Prefers fragrance-free products.' },
  },
  {
    name: 'Satu Mattila',
    property: { label: 'Home', street: 'Tapiontori 2 A 8', postalCode: '02100', city: 'Espoo', area: E, propertyType: 'apartment', sizeM2: 71, bedrooms: 2, bathrooms: 1 },
  },
  {
    name: 'Jari Peltonen',
    property: { label: 'Home', street: 'Itäranta 11', postalCode: '02110', city: 'Espoo', area: E, propertyType: 'detached_house', sizeM2: 168, bedrooms: 5, bathrooms: 3 },
  },
  {
    name: 'Leena Honkanen',
    property: { label: 'Home', street: 'Louhentie 4 B', postalCode: '02130', city: 'Espoo', area: E, propertyType: 'terraced_house', sizeM2: 96, bedrooms: 3, bathrooms: 1, pets: [{ type: 'rodent_rabbit', count: 2 }] },
  },
  {
    name: 'Tuomas Väisänen',
    property: { label: 'Home', street: 'Runeberginkatu 22 C 30', postalCode: '00100', city: 'Helsinki', area: H, propertyType: 'apartment', sizeM2: 64, bedrooms: 2, bathrooms: 1 },
  },
  {
    name: 'Marjatta Laaksonen',
    property: { label: 'Home', street: 'Liisankatu 6 A 4', postalCode: '00170', city: 'Helsinki', area: H, propertyType: 'apartment', sizeM2: 90, bedrooms: 3, bathrooms: 1, pets: [{ type: 'bird', count: 1 }], notes: 'Twice-weekly help; customer is elderly.' },
  },
  {
    name: 'Katja Karjalainen',
    property: { label: 'Home', street: 'Haukilahdenkatu 8', postalCode: '02170', city: 'Espoo', area: E, propertyType: 'detached_house', sizeM2: 155, bedrooms: 4, bathrooms: 2 },
  },
  {
    name: 'Ilkka Nurmi',
    hasNoContactDetails: true,
    property: { label: 'Home', street: 'Kontiontie 12 A 3', postalCode: '02120', city: 'Espoo', area: E, propertyType: 'apartment', sizeM2: 55, bedrooms: 1, bathrooms: 1, pets: [{ type: 'dog', count: 1 }] },
  },
  {
    name: 'Anu Hyvönen',
    property: { label: 'Home', street: 'Ilmakehä 4', postalCode: '01510', city: 'Vantaa', area: V, propertyType: 'detached_house', sizeM2: 186, bedrooms: 5, bathrooms: 2, notes: 'Large glass façade: window cleaning monthly.' },
  },
  {
    name: 'Petri Kokkonen',
    property: { label: 'Home', street: 'Asematie 15 B 9', postalCode: '01300', city: 'Vantaa', area: V, propertyType: 'apartment', sizeM2: 69, bedrooms: 2, bathrooms: 1 },
  },
  {
    name: 'Minna Soininen',
    property: { label: 'Home', street: 'Lummetie 3', postalCode: '01300', city: 'Vantaa', area: V, propertyType: 'terraced_house', sizeM2: 112, bedrooms: 3, bathrooms: 2, pets: [{ type: 'dog', count: 2 }] },
  },
  {
    name: 'Harri Tuominen',
    property: { label: 'Home', street: 'Kielotie 21', postalCode: '01300', city: 'Vantaa', area: V, propertyType: 'detached_house', sizeM2: 138, bedrooms: 4, bathrooms: 2 },
  },
  {
    name: 'Joonas Ahola',
    property: { label: 'Rental apartment', street: 'Merituulentie 6 A 14', postalCode: '02200', city: 'Espoo', area: E, propertyType: 'apartment', sizeM2: 61, bedrooms: 2, bathrooms: 1, notes: 'Tenant moving out; keys at the property manager.' },
  },
  {
    name: 'Kalliolan Tilitoimisto Oy',
    property: { label: 'Office', street: 'Hämeentie 34', postalCode: '00530', city: 'Helsinki', area: H, propertyType: 'office', sizeM2: 220, notes: 'Clean before staff arrive at 08:30.' },
  },
  {
    name: 'Kruununhaan Arkkitehdit Oy',
    property: { label: 'Office', street: 'Mariankatu 9', postalCode: '00170', city: 'Helsinki', area: H, propertyType: 'office', sizeM2: 310, notes: 'Alarm code in the key box.' },
  },
]

function sequenceId(prefix: string, index: number): string {
  return `${prefix}-${String(index + 1).padStart(2, '0')}`
}

const CUSTOMERS: Customer[] = CUSTOMER_SEEDS.map((seed, index) => {
  const contact = seed.hasNoContactDetails
    ? {}
    : {
        phone: `+358 50 000 ${String(index + 1).padStart(4, '0')}`,
        email: `${seed.name.split(' ')[0].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')}.${sequenceId('c', index)}@example.com`,
      }
  return {
    id: sequenceId('C', index),
    name: seed.name,
    ...contact,
    status: 'active',
    createdAt: SEEDED_AT,
    updatedAt: SEEDED_AT,
  }
})

const PROPERTIES: Property[] = CUSTOMER_SEEDS.map((seed, index) => ({
  pets: [],
  ...seed.property,
  id: sequenceId('P', index),
  customerId: sequenceId('C', index),
  status: 'active',
}))

type AgreementSeed = Pick<
  RecurringAgreement,
  'id' | 'serviceType' | 'frequency' | 'preferredWeekdays' | 'durationMin' | 'regularEmployeeIds'
> & {
  customer: number
  preferredStart: ClockTime
  substituteEmployeeIds?: string[]
  startDate?: IsoDate
  requiredStaff?: 2
}

/** Each agreement generates its appointments in the three seeded weeks. */
const AGREEMENT_SEEDS: AgreementSeed[] = [
  { id: 'AG-01', customer: 1, serviceType: 'regular_home', frequency: 'weekly', preferredWeekdays: ['mon'], preferredStart: '08:30', durationMin: 180, regularEmployeeIds: ['E-01'], substituteEmployeeIds: ['E-05'] },
  { id: 'AG-02', customer: 2, serviceType: 'regular_home', frequency: 'weekly', preferredWeekdays: ['mon'], preferredStart: '12:30', durationMin: 180, regularEmployeeIds: ['E-01'] },
  { id: 'AG-03', customer: 3, serviceType: 'regular_home', frequency: 'weekly', preferredWeekdays: ['tue'], preferredStart: '09:00', durationMin: 180, regularEmployeeIds: ['E-01'], substituteEmployeeIds: ['E-04'] },
  { id: 'AG-04', customer: 4, serviceType: 'regular_home', frequency: 'weekly', preferredWeekdays: ['wed'], preferredStart: '08:30', durationMin: 150, regularEmployeeIds: ['E-01'], substituteEmployeeIds: ['E-06'] },
  { id: 'AG-05', customer: 5, serviceType: 'regular_home', frequency: 'weekly', preferredWeekdays: ['thu'], preferredStart: '08:30', durationMin: 180, regularEmployeeIds: ['E-01'], substituteEmployeeIds: ['E-02'] },
  { id: 'AG-06', customer: 6, serviceType: 'regular_home', frequency: 'weekly', preferredWeekdays: ['thu'], preferredStart: '12:15', durationMin: 180, regularEmployeeIds: ['E-01'] },
  { id: 'AG-07', customer: 7, serviceType: 'regular_home', frequency: 'weekly', preferredWeekdays: ['fri'], preferredStart: '09:00', durationMin: 180, regularEmployeeIds: ['E-01'] },
  { id: 'AG-08', customer: 8, serviceType: 'regular_home', frequency: 'weekly', preferredWeekdays: ['mon', 'wed'], preferredStart: '09:00', durationMin: 180, regularEmployeeIds: ['E-02'] },
  { id: 'AG-09', customer: 9, serviceType: 'regular_home', frequency: 'weekly', preferredWeekdays: ['thu'], preferredStart: '13:00', durationMin: 180, regularEmployeeIds: ['E-02'] },
  { id: 'AG-10', customer: 10, serviceType: 'regular_home', frequency: 'weekly', preferredWeekdays: ['thu'], preferredStart: '08:00', durationMin: 180, regularEmployeeIds: ['E-03'] },
  { id: 'AG-11', customer: 11, serviceType: 'regular_home', frequency: 'weekly', preferredWeekdays: ['mon', 'fri'], preferredStart: '09:00', durationMin: 180, regularEmployeeIds: ['E-04'] },
  { id: 'AG-12', customer: 11, serviceType: 'regular_home', frequency: 'weekly', preferredWeekdays: ['thu'], preferredStart: '12:30', durationMin: 180, regularEmployeeIds: ['E-09'] },
  { id: 'AG-13', customer: 12, serviceType: 'regular_home', frequency: 'weekly', preferredWeekdays: ['mon', 'thu'], preferredStart: '08:00', durationMin: 180, regularEmployeeIds: ['E-05'] },
  { id: 'AG-14', customer: 13, serviceType: 'regular_home', frequency: 'weekly', preferredWeekdays: ['tue', 'thu'], preferredStart: '12:00', durationMin: 180, regularEmployeeIds: ['E-06'] },
  { id: 'AG-15', customer: 14, serviceType: 'window', frequency: 'monthly', preferredWeekdays: ['wed'], preferredStart: '10:00', durationMin: 180, regularEmployeeIds: ['E-07'], startDate: '2026-11-11' },
  { id: 'AG-16', customer: 15, serviceType: 'regular_home', frequency: 'weekly', preferredWeekdays: ['mon', 'thu'], preferredStart: '08:00', durationMin: 180, regularEmployeeIds: ['E-07'] },
  { id: 'AG-17', customer: 15, serviceType: 'regular_home', frequency: 'weekly', preferredWeekdays: ['tue'], preferredStart: '09:00', durationMin: 180, regularEmployeeIds: ['E-10'] },
  { id: 'AG-18', customer: 16, serviceType: 'regular_home', frequency: 'weekly', preferredWeekdays: ['thu'], preferredStart: '12:00', durationMin: 180, regularEmployeeIds: ['E-07'] },
  { id: 'AG-19', customer: 16, serviceType: 'deep', frequency: 'weekly', preferredWeekdays: ['mon', 'wed'], preferredStart: '09:00', durationMin: 180, regularEmployeeIds: ['E-10'] },
  { id: 'AG-20', customer: 17, serviceType: 'regular_home', frequency: 'weekly', preferredWeekdays: ['mon', 'fri'], preferredStart: '09:00', durationMin: 180, regularEmployeeIds: ['E-08'] },
  { id: 'AG-21', customer: 17, serviceType: 'window', frequency: 'monthly', preferredWeekdays: ['wed'], preferredStart: '09:00', durationMin: 180, regularEmployeeIds: ['E-08'], startDate: '2026-11-11' },
  { id: 'AG-22', customer: 18, serviceType: 'move_out', frequency: 'one_time', preferredWeekdays: ['tue'], preferredStart: '09:00', durationMin: 240, regularEmployeeIds: ['E-05', 'E-02'], startDate: '2026-12-08', requiredStaff: 2 },
  { id: 'AG-23', customer: 8, serviceType: 'deep', frequency: 'one_time', preferredWeekdays: ['fri'], preferredStart: '09:00', durationMin: 240, regularEmployeeIds: ['E-02', 'E-06'], startDate: '2026-12-11', requiredStaff: 2 },
  { id: 'AG-24', customer: 19, serviceType: 'office', frequency: 'weekly', preferredWeekdays: ['mon', 'wed', 'fri'], preferredStart: '07:00', durationMin: 90, regularEmployeeIds: ['E-03'], substituteEmployeeIds: ['E-09'] },
  { id: 'AG-25', customer: 20, serviceType: 'office', frequency: 'weekly', preferredWeekdays: MON_FRI, preferredStart: '06:30', durationMin: 120, regularEmployeeIds: ['E-09'], substituteEmployeeIds: ['E-03'] },
]

const SEEDED_FIRST_DAY = SEEDED_WEEK_STARTS[0]
const SEEDED_DAY_COUNT = 21

function occursOn(seed: AgreementSeed, date: IsoDate): boolean {
  if (!seed.preferredWeekdays.includes(weekdayOf(date))) return false
  const startDate = seed.startDate ?? '2025-01-01'
  if (date < startDate) return false
  const weeksSinceStart = Math.floor(daysBetween(startDate, date) / 7)
  switch (seed.frequency) {
    case 'weekly':
      return true
    case 'biweekly':
      return weeksSinceStart % 2 === 0
    case 'monthly':
      return weeksSinceStart % 4 === 0
    case 'one_time':
      return date === startDate
  }
}

/**
 * Facts that differ from the agreement pattern. Sofia covered Olli Saarinen on
 * Thu 3 Dec, which gives her the one prior visit the Thursday story relies on.
 */
const ASSIGNMENT_EXCEPTIONS: { agreementId: string; date: IsoDate; assignedEmployeeIds: string[] }[] = [
  { agreementId: 'AG-06', date: '2026-12-03', assignedEmployeeIds: ['E-03'] },
]

function buildAppointments(): Appointment[] {
  const occurrences = AGREEMENT_SEEDS.flatMap((seed) =>
    Array.from({ length: SEEDED_DAY_COUNT }, (_, offset) => addDays(SEEDED_FIRST_DAY, offset))
      .filter((date) => occursOn(seed, date))
      .map((date) => ({ seed, date })),
  )
  occurrences.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.seed.preferredStart.localeCompare(b.seed.preferredStart) ||
      a.seed.id.localeCompare(b.seed.id),
  )
  return occurrences.map(({ seed, date }, index) => {
    const exception = ASSIGNMENT_EXCEPTIONS.find(
      (candidate) => candidate.agreementId === seed.id && candidate.date === date,
    )
    return {
      id: `A-${String(index + 1).padStart(3, '0')}`,
      propertyId: sequenceId('P', seed.customer - 1),
      agreementId: seed.id,
      serviceType: seed.serviceType,
      date,
      start: seed.preferredStart,
      durationMin: seed.durationMin,
      requiredStaff: seed.requiredStaff ?? 1,
      assignedEmployeeIds: exception?.assignedEmployeeIds ?? [...seed.regularEmployeeIds],
      status: date <= PREVIOUS_WEEK_END ? 'completed' : 'scheduled',
      createdAt: SEEDED_AT,
      updatedAt: SEEDED_AT,
    }
  })
}

const AGREEMENTS: RecurringAgreement[] = AGREEMENT_SEEDS.map((seed) => ({
  id: seed.id,
  customerId: sequenceId('C', seed.customer - 1),
  propertyId: sequenceId('P', seed.customer - 1),
  serviceType: seed.serviceType,
  frequency: seed.frequency,
  preferredWeekdays: seed.preferredWeekdays,
  preferredStart: seed.preferredStart,
  durationMin: seed.durationMin,
  regularEmployeeIds: seed.regularEmployeeIds,
  substituteEmployeeIds: seed.substituteEmployeeIds ?? [],
  startDate: seed.startDate ?? '2025-01-01',
  ...(seed.frequency === 'one_time' && seed.startDate ? { endDate: seed.startDate } : {}),
  status: 'active',
}))

const WORK_TIME_ENTRIES: WorkTimeEntry[] = [
  { id: 'W-01', employeeId: 'E-05', entryType: 'office_visit', date: '2026-12-07', start: '11:30', end: '12:00', breakMin: 0, status: 'planned', notes: 'Return used mops and cloths for washing.' },
  { id: 'W-02', employeeId: 'E-07', entryType: 'office_visit', date: '2026-12-09', start: '08:30', end: '09:00', breakMin: 0, status: 'planned', notes: 'Collect window-cleaning equipment.' },
  { id: 'W-03', employeeId: 'E-02', entryType: 'office_visit', date: '2026-12-09', start: '12:30', end: '13:00', breakMin: 0, status: 'planned', notes: 'Team meeting.' },
]

const ABSENCES: Absence[] = [
  {
    id: 'AB-001',
    employeeId: 'E-10',
    startDate: '2026-12-10',
    endDate: '2026-12-11',
    reason: 'vacation',
    status: 'approved',
    verification: { method: 'supervisor_approved', by: SUPERVISOR_NAME, at: '2026-11-02T10:00:00+02:00' },
    createdBy: SUPERVISOR_NAME,
    createdAt: '2026-11-02T10:00:00+02:00',
  },
]

export function createSeedDatabase(): Database {
  // structuredClone keeps every caller's copy independent of the module constants.
  return structuredClone({
    schemaVersion: SCHEMA_VERSION,
    settings: DEFAULT_SETTINGS,
    customers: CUSTOMERS,
    properties: PROPERTIES,
    employees: EMPLOYEES,
    agreements: AGREEMENTS,
    appointments: buildAppointments(),
    workTimeEntries: WORK_TIME_ENTRIES,
    absences: ABSENCES,
    recoveries: [],
    scheduleChanges: [],
    notifications: [],
  })
}
