import type { ClockTime, IsoDate, Weekday } from './date-time'

export const SCHEMA_VERSION = 1

export const SERVICE_AREAS = ['helsinki-keskusta', 'espoo-tapiola', 'vantaa-tikkurila'] as const
export type ServiceArea = (typeof SERVICE_AREAS)[number]
/** The office is a location only: no customers or homes are there. */
export type Location = ServiceArea | 'pitajanmaki-office'

export const SERVICE_TYPES = [
  'regular_home',
  'deep',
  'window',
  'move_out',
  'office',
  'spring',
] as const
export type ServiceType = (typeof SERVICE_TYPES)[number]

export const PET_TYPES = ['dog', 'cat', 'rodent_rabbit', 'bird', 'other'] as const
export type PetType = (typeof PET_TYPES)[number]

export type TimeWindow = { start: ClockTime; end: ClockTime }

export type Customer = {
  id: string
  name: string
  phone?: string
  email?: string
  status: 'active' | 'inactive'
  createdAt: string
  updatedAt: string
}

export type Property = {
  id: string
  customerId: string
  label: string
  street: string
  postalCode: string
  city: string
  area: ServiceArea
  propertyType: 'apartment' | 'detached_house' | 'terraced_house' | 'office' | 'other'
  sizeM2: number
  bedrooms?: number
  bathrooms?: number
  pets: { type: PetType; count: number }[]
  accessNotes?: string
  notes?: string
  status: 'active' | 'inactive'
}

export type Employee = {
  id: string
  firstName: string
  lastName: string
  phone: string
  email: string
  employmentStatus: 'active' | 'inactive' | 'on_leave'
  homeArea: ServiceArea
  serviceAreas: ServiceArea[]
  skills: ServiceType[]
  petAllergies: PetType[]
  petAversions: PetType[]
  hasCar: boolean
  availability: Partial<Record<Weekday, TimeWindow>>
  familiarPropertyIds: string[]
  notes?: string
  contract: {
    type: 'full_time' | 'part_time'
    weeklyHours: number
    monthlyHours?: number
    arrangement: 'fixed_weekly' | 'average_weekly'
    referencePeriodWeeks?: number
    validFrom: IsoDate
    validTo?: IsoDate
  }
}

export type RecurringAgreement = {
  id: string
  customerId: string
  propertyId: string
  serviceType: ServiceType
  frequency: 'weekly' | 'biweekly' | 'monthly' | 'one_time'
  preferredWeekdays: Weekday[]
  preferredStart?: ClockTime
  durationMin: number
  regularEmployeeIds: string[]
  substituteEmployeeIds: string[]
  startDate: IsoDate
  endDate?: IsoDate
  status: 'active' | 'paused' | 'cancelled'
}

export type Appointment = {
  id: string
  propertyId: string
  agreementId?: string
  serviceType: ServiceType
  date: IsoDate
  start: ClockTime
  durationMin: number
  requiredStaff: 1 | 2
  assignedEmployeeIds: string[]
  status: 'scheduled' | 'completed' | 'cancelled'
  specialInstructions?: string
  createdAt: string
  updatedAt: string
}

export type WorkTimeEntry = {
  id: string
  employeeId: string
  appointmentId?: string
  entryType: 'office_visit'
  date: IsoDate
  start: ClockTime
  end: ClockTime
  breakMin: number
  status: 'planned' | 'recorded' | 'approved' | 'corrected' | 'cancelled'
  notes?: string
}

export type AbsenceReason = 'sick_leave' | 'vacation' | 'personal_leave' | 'other'

export type Absence = {
  id: string
  employeeId: string
  startDate: IsoDate
  startTime?: ClockTime
  endDate: IsoDate
  endTime?: ClockTime
  reason: AbsenceReason
  status: 'reported' | 'approved' | 'cancelled'
  verification?: { method: 'certificate_seen' | 'supervisor_approved'; by: string; at: string }
  createdBy: string
  createdAt: string
}

/**
 * A supervisor's choice for one affected appointment. Missing means "follow the
 * combined plan's recommendation", so the draft stores only deliberate choices.
 */
export type RecoveryDecision =
  | { kind: 'employee'; employeeId: string }
  | { kind: 'override'; employeeId: string; reason: string }
  | { kind: 'unresolved' }

export type RecoveryEventKind =
  | 'absence_registered'
  | 'replacement_started'
  | 'appointments_identified'
  | 'recommendations_generated'
  | 'decision'
  | 'approved'
  | 'notifications_generated'
  | 'discarded'

export type Recovery = {
  id: string
  absenceId: string
  parentRecoveryId?: string
  appointmentIds: string[]
  status: 'draft' | 'approved' | 'discarded'
  decisions: Record<string, RecoveryDecision>
  events: { at: string; kind: RecoveryEventKind; text: string }[]
  snapshot: { absentEmployeeName: string; absenceLabel: string }
  createdAt: string
  approvedAt?: string
  approvedBy?: string
}

export type ScheduleChange = {
  id: string
  recoveryId?: string
  appointmentId: string
  reason: 'employee_absence' | 'customer_request' | 'operational' | 'other'
  decision: 'recommended' | 'substituted' | 'unresolved'
  originalEmployeeIds: string[]
  newEmployeeIds: string[]
  originalDate?: IsoDate
  newDate?: IsoDate
  originalStart?: ClockTime
  newStart?: ClockTime
  override?: { reason: string; violations: string[] }
  snapshot: {
    customerName: string
    propertyLabel: string
    date: IsoDate
    start: ClockTime
    end: ClockTime
    originalNames: string[]
    newNames: string[]
    recommended?: { name: string; score: number }
    unresolvedReason?: string
  }
  changedBy: string
  status: 'proposed' | 'approved' | 'rejected'
  createdAt: string
  approvedAt?: string
}

export type NotificationStatus = 'pending' | 'simulated_sent' | 'not_applicable' | 'failed'

export type Notification = {
  id: string
  recoveryId: string
  scheduleChangeId: string
  recipientType: 'customer' | 'new_cleaner' | 'absent_cleaner'
  recipientId: string
  recipientName: string
  channel: 'sms' | 'email'
  message: string
  status: NotificationStatus
  createdAt: string
}

export type ScoringWeights = {
  familiarity: number
  disruption: number
  travel: number
  capacity: number
  preference: number
}

export type Settings = {
  dailyHardLimitMin: number
  dailyOvertimeWarningMin: number
  breakRequiredAfterMin: number
  minBreakMin: number
  minDailyRestMin: number
  weeklyOvertimeWarningMin: number
  weeklyHardLimitMin: number
  travelScoreZeroAtMin: number
  weights: ScoringWeights
}

export type Database = {
  schemaVersion: typeof SCHEMA_VERSION
  settings: Settings
  customers: Customer[]
  properties: Property[]
  employees: Employee[]
  agreements: RecurringAgreement[]
  appointments: Appointment[]
  workTimeEntries: WorkTimeEntry[]
  absences: Absence[]
  recoveries: Recovery[]
  scheduleChanges: ScheduleChange[]
  notifications: Notification[]
}

export type CommandContext = {
  /** ISO timestamp of "now"; the demo clock is anchored inside the demo week. */
  now: string
  user: { name: string }
}

export function employeeName(employee: Pick<Employee, 'firstName' | 'lastName'>): string {
  return `${employee.firstName} ${employee.lastName}`
}

export const SERVICE_TYPE_LABEL: Record<ServiceType, string> = {
  regular_home: 'Regular home cleaning',
  deep: 'Deep cleaning',
  window: 'Window cleaning',
  move_out: 'Move-out cleaning',
  office: 'Office cleaning',
  spring: 'Spring cleaning',
}

export const AREA_LABEL: Record<Location, string> = {
  'helsinki-keskusta': 'Helsinki-Keskusta',
  'espoo-tapiola': 'Espoo-Tapiola',
  'vantaa-tikkurila': 'Vantaa-Tikkurila',
  'pitajanmaki-office': 'Pitäjänmäki office',
}

export const PET_LABEL: Record<PetType, { one: string; many: string }> = {
  dog: { one: 'dog', many: 'dogs' },
  cat: { one: 'cat', many: 'cats' },
  rodent_rabbit: { one: 'rodent/rabbit', many: 'rodents/rabbits' },
  bird: { one: 'bird', many: 'birds' },
  other: { one: 'other pet', many: 'other pets' },
}

export const ABSENCE_REASON_LABEL: Record<AbsenceReason, string> = {
  sick_leave: 'Sick leave',
  vacation: 'Vacation',
  personal_leave: 'Personal leave',
  other: 'Other',
}
