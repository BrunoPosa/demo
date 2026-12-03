import type { Appointment, Database, Recovery } from '../model'
import type { CommandResult } from './recovery'

function isUpcomingFor(appointment: Appointment, employeeId: string): boolean {
  return appointment.status === 'scheduled' && appointment.assignedEmployeeIds.includes(employeeId)
}

export function deleteEmployeeImpact(db: Database, employeeId: string) {
  return { appointmentCount: db.appointments.filter((appointment) => isUpcomingFor(appointment, employeeId)).length }
}

/**
 * Removes the employee from scheduled appointments, so those become understaffed.
 * Completed appointments keep the ID: they record who did the work and need no cover.
 */
export function deleteEmployee(db: Database, input: { employeeId: string }): CommandResult {
  if (!db.employees.some((employee) => employee.id === input.employeeId)) return { ok: false, error: 'Employee not found.' }
  const without = (ids: string[]) => ids.filter((id) => id !== input.employeeId)
  return {
    ok: true,
    db: {
      ...db,
      employees: db.employees.filter((employee) => employee.id !== input.employeeId),
      appointments: db.appointments.map((appointment) =>
        isUpcomingFor(appointment, input.employeeId)
          ? { ...appointment, assignedEmployeeIds: without(appointment.assignedEmployeeIds) }
          : appointment,
      ),
      agreements: db.agreements.map((agreement) => ({
        ...agreement,
        regularEmployeeIds: without(agreement.regularEmployeeIds),
        substituteEmployeeIds: without(agreement.substituteEmployeeIds),
      })),
      workTimeEntries: db.workTimeEntries.filter((entry) => entry.employeeId !== input.employeeId),
      recoveries: db.recoveries.map((recovery) =>
        recovery.status === 'draft'
          ? {
              ...recovery,
              decisions: Object.fromEntries(
                Object.entries(recovery.decisions).filter(
                  ([, decision]) => decision.kind === 'unresolved' || decision.employeeId !== input.employeeId,
                ),
              ),
            }
          : recovery,
      ),
    },
  }
}

export function deleteCustomerImpact(db: Database, customerId: string) {
  const propertyIds = db.properties.filter((property) => property.customerId === customerId).map((property) => property.id)
  return {
    propertyCount: propertyIds.length,
    agreementCount: db.agreements.filter((agreement) => agreement.customerId === customerId).length,
    appointmentCount: db.appointments.filter((appointment) => propertyIds.includes(appointment.propertyId)).length,
  }
}

/** Cascades to properties, agreements and appointments. History keeps its snapshots. */
export function deleteCustomer(db: Database, input: { customerId: string }): CommandResult {
  if (!db.customers.some((customer) => customer.id === input.customerId)) return { ok: false, error: 'Customer not found.' }
  const propertyIds = new Set(db.properties.filter((property) => property.customerId === input.customerId).map((property) => property.id))
  const removedAppointmentIds = new Set(
    db.appointments.filter((appointment) => propertyIds.has(appointment.propertyId)).map((appointment) => appointment.id),
  )
  const pruneDraft = (recovery: Recovery): Recovery =>
    recovery.status !== 'draft'
      ? recovery
      : {
          ...recovery,
          appointmentIds: recovery.appointmentIds.filter((id) => !removedAppointmentIds.has(id)),
          decisions: Object.fromEntries(Object.entries(recovery.decisions).filter(([id]) => !removedAppointmentIds.has(id))),
        }
  return {
    ok: true,
    db: {
      ...db,
      customers: db.customers.filter((customer) => customer.id !== input.customerId),
      properties: db.properties.filter((property) => !propertyIds.has(property.id)),
      agreements: db.agreements.filter((agreement) => agreement.customerId !== input.customerId),
      appointments: db.appointments.filter((appointment) => !removedAppointmentIds.has(appointment.id)),
      employees: db.employees.map((employee) => ({
        ...employee,
        familiarPropertyIds: employee.familiarPropertyIds.filter((id) => !propertyIds.has(id)),
      })),
      recoveries: db.recoveries.map(pruneDraft),
    },
  }
}
