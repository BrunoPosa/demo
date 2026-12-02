import { DEFAULT_SETTINGS } from '@/data/seed'
import type { ClockTime, IsoDate } from './date-time'
import { SCHEMA_VERSION, type Appointment, type Database, type Employee, type Property, type ServiceArea } from './model'

export const FIXTURE_TIMESTAMP = '2026-12-01T09:00:00+02:00'

export function fixtureDb(parts: Partial<Database>): Database {
  return {
    schemaVersion: SCHEMA_VERSION,
    settings: structuredClone(DEFAULT_SETTINGS),
    customers: [],
    properties: [],
    employees: [],
    agreements: [],
    appointments: [],
    workTimeEntries: [],
    absences: [],
    recoveries: [],
    scheduleChanges: [],
    notifications: [],
    ...parts,
  }
}

const ALL_DAY = { start: '00:00', end: '23:59' } as const

export function fixtureEmployee(overrides: Partial<Employee> & { id: string }): Employee {
  return {
    firstName: overrides.id,
    lastName: 'Test',
    phone: '+358 40 000 0000',
    email: 'test@example.com',
    employmentStatus: 'active',
    homeArea: 'espoo-tapiola',
    serviceAreas: ['espoo-tapiola', 'helsinki-keskusta', 'vantaa-tikkurila'],
    skills: ['regular_home', 'deep', 'window', 'move_out', 'office'],
    petAllergies: [],
    petAversions: [],
    hasCar: true,
    availability: { mon: ALL_DAY, tue: ALL_DAY, wed: ALL_DAY, thu: ALL_DAY, fri: ALL_DAY, sat: ALL_DAY, sun: ALL_DAY },
    familiarPropertyIds: [],
    contract: { type: 'full_time', weeklyHours: 60, arrangement: 'fixed_weekly', validFrom: '2020-01-01' },
    ...overrides,
  }
}

export function fixtureProperty(id: string, area: ServiceArea, pets: Property['pets'] = []): Property {
  return {
    id,
    customerId: `C-${id}`,
    label: 'Home',
    street: 'Testitie 1',
    postalCode: '00100',
    city: 'Helsinki',
    area,
    propertyType: 'apartment',
    sizeM2: 50,
    pets,
    status: 'active',
  }
}

export function fixtureAppointment(
  id: string,
  propertyId: string,
  date: IsoDate,
  start: ClockTime,
  durationMin: number,
  assignedEmployeeIds: string[] = [],
  overrides: Partial<Appointment> = {},
): Appointment {
  return {
    id,
    propertyId,
    serviceType: 'regular_home',
    date,
    start,
    durationMin,
    requiredStaff: 1,
    assignedEmployeeIds,
    status: 'scheduled',
    createdAt: FIXTURE_TIMESTAMP,
    updatedAt: FIXTURE_TIMESTAMP,
    ...overrides,
  }
}
