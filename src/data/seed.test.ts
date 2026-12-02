import { describe, expect, it } from 'vitest'
import { weekdayOf } from '@/domain/date-time'
import { SERVICE_TYPES, type Database } from '@/domain/model'
import { createSeedDatabase, DEMO_SCENARIOS, SEEDED_WEEK_STARTS } from './seed'

const db = createSeedDatabase()

function idsOf(records: { id: string }[]): string[] {
  return records.map((record) => record.id)
}

function appointmentsOf(seed: Database, employeeId: string, date: string) {
  return seed.appointments
    .filter((appointment) => appointment.date === date && appointment.assignedEmployeeIds.includes(employeeId))
    .map((appointment) => {
      const property = seed.properties.find((candidate) => candidate.id === appointment.propertyId)
      const customer = seed.customers.find((candidate) => candidate.id === property?.customerId)
      return { start: appointment.start, durationMin: appointment.durationMin, area: property?.area, customer: customer?.name, serviceType: appointment.serviceType }
    })
}

describe('seed integrity', () => {
  it('has the brief’s collection sizes', () => {
    expect(db.employees).toHaveLength(10)
    expect(db.customers).toHaveLength(20)
    expect(db.recoveries).toEqual([])
    expect(db.scheduleChanges).toEqual([])
    expect(db.notifications).toEqual([])
  })

  it('uses unique IDs in every collection', () => {
    for (const collection of [db.customers, db.properties, db.employees, db.agreements, db.appointments, db.workTimeEntries, db.absences]) {
      const ids = idsOf(collection)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })

  it('resolves every reference', () => {
    const customerIds = new Set(idsOf(db.customers))
    const propertyIds = new Set(idsOf(db.properties))
    const employeeIds = new Set(idsOf(db.employees))
    const agreementIds = new Set(idsOf(db.agreements))

    for (const property of db.properties) expect(customerIds).toContain(property.customerId)
    for (const agreement of db.agreements) {
      expect(customerIds).toContain(agreement.customerId)
      expect(propertyIds).toContain(agreement.propertyId)
      for (const id of [...agreement.regularEmployeeIds, ...agreement.substituteEmployeeIds]) expect(employeeIds).toContain(id)
    }
    for (const appointment of db.appointments) {
      expect(propertyIds).toContain(appointment.propertyId)
      if (appointment.agreementId) expect(agreementIds).toContain(appointment.agreementId)
      for (const id of appointment.assignedEmployeeIds) expect(employeeIds).toContain(id)
      expect(appointment.assignedEmployeeIds).toHaveLength(appointment.requiredStaff)
    }
    for (const employee of db.employees) for (const id of employee.familiarPropertyIds) expect(propertyIds).toContain(id)
    for (const entry of [...db.workTimeEntries, ...db.absences]) expect(employeeIds).toContain(entry.employeeId)
  })

  it('only schedules work an assigned employee is skilled for', () => {
    for (const appointment of db.appointments) {
      for (const employeeId of appointment.assignedEmployeeIds) {
        const employee = db.employees.find((candidate) => candidate.id === employeeId)
        expect(employee?.skills, `${appointment.id} ${employeeId}`).toContain(appointment.serviceType)
      }
    }
  })

  it('covers the three seeded weeks and nothing outside them', () => {
    const dates = db.appointments.map((appointment) => appointment.date).sort()
    expect(dates[0] >= SEEDED_WEEK_STARTS[0]).toBe(true)
    expect(dates.at(-1)).toBe('2026-12-18')
    for (const weekStart of SEEDED_WEEK_STARTS) {
      expect(db.appointments.some((appointment) => appointment.date === weekStart)).toBe(true)
    }
  })

  it('includes pair jobs, early office cleaning and no spring cleaning', () => {
    expect(db.appointments.filter((appointment) => appointment.requiredStaff === 2)).toHaveLength(2)
    const officeStarts = db.appointments.filter((appointment) => appointment.serviceType === 'office').map((appointment) => appointment.start)
    expect(new Set(officeStarts)).toEqual(new Set(['06:30', '07:00']))
    expect(db.properties.filter((property) => property.propertyType === 'office').length).toBeGreaterThanOrEqual(2)
    expect(db.appointments.some((appointment) => appointment.serviceType === 'spring')).toBe(false)
    expect(SERVICE_TYPES).toContain('spring')
  })

  it('marks only 1–2 employees with monthly hours and one customer without contact details', () => {
    expect(db.employees.filter((employee) => employee.contract.monthlyHours !== undefined)).toHaveLength(2)
    expect(db.customers.filter((customer) => !customer.phone && !customer.email)).toHaveLength(1)
    for (const customer of db.customers) if (customer.email) expect(customer.email).toMatch(/@example\.com$/)
    for (const employee of db.employees) expect(employee.email).toMatch(/^[a-z.]+@example\.com$/)
  })

  it('returns an independent copy each time', () => {
    const copy = createSeedDatabase()
    copy.employees.length = 0
    expect(createSeedDatabase().employees).toHaveLength(10)
  })
})

describe('Anna’s Thursday scenario facts', () => {
  it('gives Anna exactly two Thursday jobs: Espoo 08:30 and Helsinki 12:15, three hours each', () => {
    expect(weekdayOf('2026-12-10')).toBe('thu')
    expect(appointmentsOf(db, 'E-01', '2026-12-10')).toEqual([
      { start: '08:30', durationMin: 180, area: 'espoo-tapiola', customer: 'Hannele Rantanen', serviceType: 'regular_home' },
      { start: '12:15', durationMin: 180, area: 'helsinki-keskusta', customer: 'Olli Saarinen', serviceType: 'regular_home' },
    ])
  })

  it('makes Mika the substitute for Customer A and gives him a Thursday afternoon job', () => {
    expect(db.agreements.find((agreement) => agreement.id === 'AG-05')?.substituteEmployeeIds).toEqual(['E-02'])
    expect(appointmentsOf(db, 'E-02', '2026-12-10').map((job) => job.start)).toEqual(['13:00'])
  })

  it('gives Sofia a nearby Thursday morning job and one prior visit to Customer B on Thu 3 Dec', () => {
    expect(appointmentsOf(db, 'E-03', '2026-12-10')).toEqual([
      expect.objectContaining({ start: '08:00', area: 'helsinki-keskusta' }),
    ])
    const sofiaVisitsToB = db.appointments.filter(
      (appointment) => appointment.propertyId === 'P-06' && appointment.date < '2026-12-10' && appointment.assignedEmployeeIds.includes('E-03'),
    )
    expect(sofiaVisitsToB.map((appointment) => appointment.date)).toEqual(['2026-12-03'])
  })

  it('limits Laura to Thursday mornings and has a cat-allergic cleaner for the cat home', () => {
    expect(db.employees.find((employee) => employee.id === 'E-04')?.availability.thu).toEqual({ start: '08:00', end: '13:00' })
    expect(db.properties.find((property) => property.id === 'P-05')?.pets).toEqual([{ type: 'cat', count: 2 }])
    expect(db.employees.find((employee) => employee.id === 'E-06')?.petAllergies).toEqual(['cat'])
  })
})

describe('Wednesday no-replacement scenario facts', () => {
  it('gives Ville a Wednesday window-cleaning job that only one other, busy, employee could do', () => {
    expect(appointmentsOf(db, 'E-07', '2026-12-09')).toEqual([
      expect.objectContaining({ start: '10:00', serviceType: 'window' }),
    ])
    const windowCleaners = db.employees.filter((employee) => employee.skills.includes('window')).map((employee) => employee.id)
    expect(windowCleaners).toEqual(['E-07', 'E-08'])
    expect(appointmentsOf(db, 'E-08', '2026-12-09')).toEqual([
      expect.objectContaining({ start: '09:00', serviceType: 'window' }),
    ])
  })

  it('has an office visit for Ville that day', () => {
    expect(db.workTimeEntries.filter((entry) => entry.employeeId === 'E-07' && entry.date === '2026-12-09')).toHaveLength(1)
  })
})

describe('demo scenarios', () => {
  it('prefill the three scenario absences', () => {
    expect(DEMO_SCENARIOS.map((scenario) => scenario.absence)).toEqual([
      { employeeId: 'E-01', startDate: '2026-12-10', endDate: '2026-12-10', reason: 'sick_leave' },
      { employeeId: 'E-07', startDate: '2026-12-09', endDate: '2026-12-09', reason: 'sick_leave' },
      { employeeId: 'E-01', startDate: '2026-12-17', endDate: '2026-12-17', reason: 'sick_leave' },
    ])
  })
})
