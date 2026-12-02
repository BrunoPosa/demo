import { describe, expect, it } from 'vitest'
import { createSeedDatabase } from '@/data/seed'
import { fromMinutes, toMinutes, weekdayOf, type IsoDate } from '../date-time'
import type { Absence, Appointment, Database, Employee } from '../model'
import { fixtureAppointment, fixtureDb, fixtureEmployee, fixtureProperty } from '../test-fixtures'
import { checkAssignment, type HardRule } from './constraints'
import { employeeDayPlan } from './working-time'

const THU: IsoDate = '2026-12-10'

function rules(db: Database, appointment: Appointment, employee: Employee) {
  const check = checkAssignment(db, appointment, employee)
  return { hard: check.violations.map((finding) => finding.rule), warnings: check.warnings.map((finding) => finding.rule), check }
}

/** One existing Espoo job of `existingMin`, then the new 3-h Espoo job after travel and `idleMin`. */
function dayWith(existingMin: number, idleMin: number, overrides: Partial<Employee> = {}) {
  const employee = fixtureEmployee({ id: 'E-1', ...overrides })
  const existing = fixtureAppointment('A-1', 'P-E', THU, '06:00', existingMin, ['E-1'])
  const newStart = fromMinutes(toMinutes('06:00') + existingMin + 15 + idleMin)
  const target = fixtureAppointment('A-2', 'P-E', THU, newStart, 180)
  const db = fixtureDb({ employees: [employee], properties: [fixtureProperty('P-E', 'espoo-tapiola')], appointments: [existing, target] })
  return { db, employee, target }
}

describe('break rule: more than 6 h needs a 30-min break between locations', () => {
  it('passes at exactly 6 h with no gap', () => {
    const { db, employee, target } = dayWith(165, 0)
    expect(rules(db, target, employee).check.after.workMinutes).toBe(360)
    expect(rules(db, target, employee).hard).not.toContain('break')
  })

  it('fails just above 6 h with no gap', () => {
    const { db, employee, target } = dayWith(166, 0)
    expect(rules(db, target, employee).check.after.workMinutes).toBe(361)
    expect(rules(db, target, employee).hard).toContain('break')
  })

  it('passes with exactly 30 idle minutes and fails with 29', () => {
    const withBreak = dayWith(166, 30)
    expect(rules(withBreak.db, withBreak.target, withBreak.employee).hard).toEqual([])
    const { db, employee, target } = dayWith(166, 29)
    expect(rules(db, target, employee).hard).toEqual(['break'])
  })
})

describe('daily working-time limits', () => {
  it('warns above 8 h and blocks above 9 h', () => {
    const at8h = dayWith(285, 30)
    expect(rules(at8h.db, at8h.target, at8h.employee).check.after.workMinutes).toBe(480)
    expect(rules(at8h.db, at8h.target, at8h.employee).warnings).not.toContain('daily_overtime')

    const above8h = dayWith(286, 30)
    expect(rules(above8h.db, above8h.target, above8h.employee).warnings).toContain('daily_overtime')

    const at9h = dayWith(345, 30)
    expect(rules(at9h.db, at9h.target, at9h.employee).check.after.workMinutes).toBe(540)
    expect(rules(at9h.db, at9h.target, at9h.employee).hard).toEqual([])

    const above9h = dayWith(346, 30)
    expect(rules(above9h.db, above9h.target, above9h.employee).hard).toEqual(['daily_limit'])
  })
})

describe('weekly limits', () => {
  function weekOf(existingDailyMin: number, weeklyHours: number) {
    const employee = fixtureEmployee({ id: 'E-1', contract: { type: 'full_time', weeklyHours, arrangement: 'fixed_weekly', validFrom: '2020-01-01' } })
    const days: IsoDate[] = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-11']
    const appointments = days.map((date, index) => fixtureAppointment(`A-${index}`, 'P-E', date, '08:00', existingDailyMin, ['E-1']))
    const target = fixtureAppointment('A-T', 'P-E', THU, '08:00', 180)
    const db = fixtureDb({ employees: [employee], properties: [fixtureProperty('P-E', 'espoo-tapiola')], appointments: [...appointments, target] })
    return rules(db, target, employee)
  }

  it('warns above contract, warns above 40 h, blocks above 45 h', () => {
    expect(weekOf(480, 40).warnings).toEqual([])
    expect(weekOf(480, 35).warnings).toEqual([])
    expect(weekOf(480, 34.9).warnings).toEqual(['weekly_additional'])
    expect(weekOf(555, 60).warnings).toEqual([])
    expect(weekOf(556, 60).warnings).toEqual(['weekly_overtime'])
    const at45h = weekOf(630, 60)
    expect(at45h.check.weekMinutesAfter).toBe(2700)
    expect(at45h.hard).toEqual([])
    expect(at45h.warnings).toEqual(['weekly_overtime'])
  })

  it('blocks a week above 45 h even when each day is within limits', () => {
    const employee = fixtureEmployee({ id: 'E-1' })
    const dates: IsoDate[] = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-11', '2026-12-12']
    const appointments = dates.map((date, index) => fixtureAppointment(`A-${index}`, 'P-E', date, '08:00', 500, ['E-1']))
    const target = fixtureAppointment('A-T', 'P-E', THU, '08:00', 201)
    const db = fixtureDb({ employees: [employee], properties: [fixtureProperty('P-E', 'espoo-tapiola')], appointments: [...appointments, target] })
    expect(rules(db, target, employee).hard).toEqual(['weekly_limit'])
    const exactly = { ...target, durationMin: 200 }
    expect(rules({ ...db, appointments: [...appointments, exactly] }, exactly, employee).hard).toEqual([])
  })
})

describe('availability, overlap and travel', () => {
  const properties = [fixtureProperty('P-E', 'espoo-tapiola'), fixtureProperty('P-H', 'helsinki-keskusta')]

  it('accepts a job ending exactly at the end of availability and rejects one minute later', () => {
    const employee = fixtureEmployee({ id: 'E-1', availability: { thu: { start: '08:00', end: '13:00' } } })
    const fits = fixtureAppointment('A-1', 'P-H', THU, '10:00', 180)
    const late = fixtureAppointment('A-2', 'P-H', THU, '10:01', 180)
    const early = fixtureAppointment('A-3', 'P-H', THU, '07:59', 60)
    const db = fixtureDb({ employees: [employee], properties, appointments: [fits, late, early] })
    expect(rules(db, fits, employee).hard).toEqual([])
    expect(checkAssignment(db, late, employee).violations).toEqual([{ rule: 'availability', message: 'Available only until 13:00 on Thursdays' }])
    expect(rules(db, early, employee).hard).toEqual(['availability'])
    const friday = fixtureAppointment('A-4', 'P-H', '2026-12-11', '10:00', 60)
    expect(checkAssignment({ ...db, appointments: [friday] }, friday, employee).violations[0].message).toBe('Not available on Fridays')
  })

  it('needs the full travel time between Espoo and Helsinki', () => {
    const employee = fixtureEmployee({ id: 'E-1' })
    const existing = fixtureAppointment('A-1', 'P-E', THU, '08:00', 180, ['E-1'])
    const exact = fixtureAppointment('A-2', 'P-H', THU, '11:30', 60)
    const short = fixtureAppointment('A-3', 'P-H', THU, '11:29', 60)
    const db = fixtureDb({ employees: [employee], properties, appointments: [existing, exact, short] })
    expect(rules(db, exact, employee).hard).toEqual([])
    expect(checkAssignment(db, short, employee).violations).toEqual([
      { rule: 'travel', message: 'Not enough travel time from Espoo-Tapiola (needs 30 min, has 29 min)' },
    ])
  })

  it('detects overlap with jobs and office visits, including a job nested inside a longer stop', () => {
    const employee = fixtureEmployee({ id: 'E-1' })
    const long = fixtureAppointment('A-1', 'P-E', THU, '08:00', 480, ['E-1'])
    const nested = fixtureAppointment('A-2', 'P-E', THU, '10:00', 60)
    const db = fixtureDb({
      employees: [employee],
      properties,
      appointments: [long, nested],
      workTimeEntries: [{ id: 'W-1', employeeId: 'E-1', entryType: 'office_visit', date: THU, start: '10:30', end: '11:00', breakMin: 0, status: 'planned' }],
    })
    expect(rules(db, nested, employee).hard).toEqual(['overlap', 'overlap'])
  })
})

describe('absence intervals', () => {
  const absence: Absence = {
    id: 'AB-1',
    employeeId: 'E-1',
    startDate: THU,
    startTime: '12:00',
    endDate: '2026-12-11',
    endTime: '10:00',
    reason: 'sick_leave',
    status: 'reported',
    createdBy: 'Test',
    createdAt: '2026-12-10T07:00:00+02:00',
  }
  const employee = fixtureEmployee({ id: 'E-1' })
  const property = fixtureProperty('P-E', 'espoo-tapiola')

  it.each([
    [THU, '08:00', 240, false],
    [THU, '11:00', 90, true],
    [THU, '18:00', 60, true],
    ['2026-12-11', '09:00', 90, true],
    ['2026-12-11', '10:00', 60, false],
  ] as const)('%s %s for %i min → absent: %s', (date, start, durationMin, isAbsent) => {
    const target = fixtureAppointment('A-1', 'P-E', date, start, durationMin)
    const db = fixtureDb({ employees: [employee], properties: [property], appointments: [target], absences: [absence] })
    expect(rules(db, target, employee).hard.includes('absent')).toBe(isAbsent)
  })

  it('ignores cancelled absences', () => {
    const target = fixtureAppointment('A-1', 'P-E', THU, '13:00', 60)
    const db = fixtureDb({ employees: [employee], properties: [property], appointments: [target], absences: [{ ...absence, status: 'cancelled' }] })
    expect(rules(db, target, employee).hard).toEqual([])
  })
})

describe('skills, pets, rest and status', () => {
  it('names the missing skill and the pet behind an allergy', () => {
    const employee = fixtureEmployee({ id: 'E-1', skills: ['regular_home'], petAllergies: ['cat'], petAversions: ['dog'] })
    const property = fixtureProperty('P-E', 'espoo-tapiola', [{ type: 'cat', count: 2 }, { type: 'dog', count: 1 }])
    const target = fixtureAppointment('A-1', 'P-E', THU, '09:00', 120, [], { serviceType: 'window' })
    const check = checkAssignment(fixtureDb({ employees: [employee], properties: [property], appointments: [target] }), target, employee)
    expect(check.violations.map((finding) => finding.message)).toEqual([
      'Missing skill: Window cleaning',
      'Allergic to cats (property has 2 cats)',
    ])
    expect(check.warnings.map((finding) => finding.message)).toEqual(['Prefers to avoid dogs (property has 1 dog)'])
  })

  it('enforces 11 h of daily rest across midnight', () => {
    const employee = fixtureEmployee({ id: 'E-1' })
    const evening = fixtureAppointment('A-1', 'P-E', '2026-12-09', '17:00', 180, ['E-1'])
    const early = fixtureAppointment('A-2', 'P-E', THU, '06:59', 60)
    const ok = fixtureAppointment('A-3', 'P-E', THU, '07:00', 60)
    const db = fixtureDb({ employees: [employee], properties: [fixtureProperty('P-E', 'espoo-tapiola')], appointments: [evening, early, ok] })
    expect(checkAssignment(db, early, employee).violations).toEqual([
      { rule: 'daily_rest', message: 'Only 10 h 59 min of daily rest (minimum 11 h)' },
    ])
    expect(rules(db, ok, employee).hard).toEqual([])
  })

  it('rejects inactive employees and employees already on the job', () => {
    const inactive = fixtureEmployee({ id: 'E-1', employmentStatus: 'inactive' })
    const target = fixtureAppointment('A-1', 'P-E', THU, '09:00', 60, ['E-2'], { requiredStaff: 2 })
    const db = fixtureDb({ employees: [inactive], properties: [fixtureProperty('P-E', 'espoo-tapiola')], appointments: [target] })
    expect(rules(db, target, inactive).hard).toEqual(['inactive'])
    const partner = fixtureEmployee({ id: 'E-2' })
    expect(rules({ ...db, employees: [partner] }, target, partner).hard).toContain('already_assigned')
  })

  it('warns, not blocks, outside preferred service areas', () => {
    const employee = fixtureEmployee({ id: 'E-1', serviceAreas: ['helsinki-keskusta'] })
    const target = fixtureAppointment('A-1', 'P-E', THU, '09:00', 60)
    const db = fixtureDb({ employees: [employee], properties: [fixtureProperty('P-E', 'espoo-tapiola')], appointments: [target] })
    expect(checkAssignment(db, target, employee)).toMatchObject({
      violations: [],
      warnings: [{ rule: 'outside_area', message: 'Outside preferred service areas (Espoo-Tapiola)' }],
    })
  })
})

describe('the seeded Thursday story', () => {
  const seed = createSeedDatabase()
  const [customerA, customerB] = seed.appointments.filter((appointment) => appointment.date === THU && appointment.assignedEmployeeIds.includes('E-01'))
  const byId = (id: string) => {
    const employee = seed.employees.find((candidate) => candidate.id === id)
    if (!employee) throw new Error(id)
    return employee
  }
  const without = (appointment: Appointment) => new Map([[appointment.id, [] as string[]]])
  const hardFor = (appointment: Appointment, employeeId: string): HardRule[] =>
    checkAssignment(seed, appointment, byId(employeeId), without(appointment)).violations.map((finding) => finding.rule)

  it('leaves exactly Mika and Laura feasible for Customer A', () => {
    const feasible = seed.employees.filter((employee) => employee.id !== 'E-01' && hardFor(customerA, employee.id).length === 0)
    expect(feasible.map((employee) => employee.firstName)).toEqual(['Mika', 'Laura'])
    expect(checkAssignment(seed, customerA, byId('E-06'), without(customerA)).violations.map((finding) => finding.message)).toContain(
      'Allergic to cats (property has 2 cats)',
    )
  })

  it('leaves exactly Sofia and Juha feasible for Customer B; Laura and Mika are blocked', () => {
    const feasible = seed.employees.filter((employee) => employee.id !== 'E-01' && hardFor(customerB, employee.id).length === 0)
    expect(feasible.map((employee) => employee.firstName)).toEqual(['Sofia', 'Juha'])
    expect(checkAssignment(seed, customerB, byId('E-04'), without(customerB)).violations.map((finding) => finding.message)).toEqual([
      'Available only until 13:00 on Thursdays',
    ])
    expect(hardFor(customerB, 'E-02')).toEqual(['overlap'])
  })

  it('blocks Timo on Thursdays and Kaisa during her vacation', () => {
    expect(hardFor(customerA, 'E-08')).toEqual(['availability'])
    expect(hardFor(customerA, 'E-10')).toEqual(['absent'])
  })
})

describe('the seeded schedule', () => {
  it('keeps every seeded employee-day within the hard rules, except Anna’s Thursdays', () => {
    const seed = createSeedDatabase()
    const dates = [...new Set(seed.appointments.map((appointment) => appointment.date))]
    const problems: string[] = []
    for (const employee of seed.employees) {
      for (const date of dates) {
        const plan = employeeDayPlan(seed, employee, date)
        if (plan.stops.length === 0) continue
        const window = employee.availability[weekdayOf(date)]
        const isOutsideAvailability =
          !window || plan.stops.some((stop) => stop.startMin < toMinutes(window.start) || stop.endMin > toMinutes(window.end))
        const hasTravelConflict = plan.betweenLegs.some((leg) => leg.idleMin < 0)
        const needsBreak = plan.workMinutes > seed.settings.breakRequiredAfterMin && plan.longestIdleMin < seed.settings.minBreakMin
        if (isOutsideAvailability || hasTravelConflict || needsBreak || plan.workMinutes > seed.settings.dailyHardLimitMin) {
          problems.push(`${employee.firstName} ${date}`)
        }
      }
    }
    // The brief fixes Anna's Thursday at 08:30 Espoo + 12:15 Helsinki: 15 idle minutes after travel.
    expect(problems).toEqual(['Anna 2026-12-10', 'Anna 2026-12-17'])
  })
})
