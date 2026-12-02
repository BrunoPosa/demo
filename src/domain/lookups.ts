import { formatShortDate, fromMinutes } from './date-time'
import { ABSENCE_REASON_LABEL, employeeName, type Absence, type Appointment, type Database } from './model'
import { appointmentEndMin } from './scheduling/working-time'

/** Lookups that tolerate IDs pointing at deleted records. */
export function appointmentContext(db: Database, appointment: Appointment) {
  const property = db.properties.find((candidate) => candidate.id === appointment.propertyId)
  const customer = db.customers.find((candidate) => candidate.id === property?.customerId)
  return {
    property,
    customer,
    customerName: customer?.name ?? 'Deleted customer',
    propertyLabel: property ? `${property.label}, ${property.street}, ${property.city}` : 'Deleted property',
    end: fromMinutes(appointmentEndMin(appointment)),
  }
}

export function nameOf(db: Database, employeeId: string): string {
  const employee = db.employees.find((candidate) => candidate.id === employeeId)
  return employee ? employeeName(employee) : 'Deleted employee'
}

export function absenceLabel(absence: Absence): string {
  const startLabel = [formatShortDate(absence.startDate), absence.startTime].filter(Boolean).join(' ')
  const isSameDay = absence.startDate === absence.endDate
  const endLabel = [isSameDay ? undefined : formatShortDate(absence.endDate), absence.endTime].filter(Boolean).join(' ')
  return `${ABSENCE_REASON_LABEL[absence.reason]}, ${endLabel ? `${startLabel} – ${endLabel}` : startLabel}`
}
