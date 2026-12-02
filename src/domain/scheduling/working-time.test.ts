import { describe, expect, it } from 'vitest'
import { fixtureAppointment, fixtureDb, fixtureEmployee, fixtureProperty } from '../test-fixtures'
import { travelMinutes } from './travel'
import { employeeDayPlan, weekWorkMinutes } from './working-time'

describe('travelMinutes', () => {
  it('uses the symmetric matrix and same-area estimate', () => {
    expect(travelMinutes('espoo-tapiola', 'espoo-tapiola')).toBe(15)
    expect(travelMinutes('helsinki-keskusta', 'espoo-tapiola')).toBe(30)
    expect(travelMinutes('espoo-tapiola', 'helsinki-keskusta')).toBe(30)
    expect(travelMinutes('vantaa-tikkurila', 'helsinki-keskusta')).toBe(35)
    expect(travelMinutes('espoo-tapiola', 'vantaa-tikkurila')).toBe(45)
  })

  it('includes the Pitäjänmäki office legs', () => {
    expect(travelMinutes('pitajanmaki-office', 'helsinki-keskusta')).toBe(20)
    expect(travelMinutes('espoo-tapiola', 'pitajanmaki-office')).toBe(20)
    expect(travelMinutes('vantaa-tikkurila', 'pitajanmaki-office')).toBe(30)
  })
})

const employee = fixtureEmployee({ id: 'E-1', homeArea: 'espoo-tapiola' })
const properties = [fixtureProperty('P-E', 'espoo-tapiola'), fixtureProperty('P-H', 'helsinki-keskusta')]

describe('employeeDayPlan', () => {
  it('excludes the home commute from working time but keeps it as travel', () => {
    const db = fixtureDb({
      employees: [employee],
      properties,
      appointments: [fixtureAppointment('A-1', 'P-H', '2026-12-10', '09:00', 180, ['E-1'])],
    })
    const plan = employeeDayPlan(db, employee, '2026-12-10')
    expect(plan.workMinutes).toBe(180)
    expect(plan.commuteMin).toBe(60)
    expect(plan.workdaySpanMin).toBe(180)
  })

  it('counts travel between work locations as work and reports idle time', () => {
    const db = fixtureDb({
      employees: [employee],
      properties,
      appointments: [
        fixtureAppointment('A-1', 'P-E', '2026-12-10', '08:30', 180, ['E-1']),
        fixtureAppointment('A-2', 'P-H', '2026-12-10', '12:15', 180, ['E-1']),
      ],
    })
    const plan = employeeDayPlan(db, employee, '2026-12-10')
    expect(plan.workMinutes).toBe(390)
    expect(plan.betweenLegs.map((leg) => [leg.travelMin, leg.idleMin])).toEqual([[30, 15]])
    expect(plan.workdaySpanMin).toBe(405)
    expect(plan.lunchBreak).toBeUndefined()
  })

  it('counts office visits and their legs as work', () => {
    const db = fixtureDb({
      employees: [employee],
      properties,
      appointments: [fixtureAppointment('A-1', 'P-E', '2026-12-10', '08:00', 180, ['E-1'])],
      workTimeEntries: [
        { id: 'W-1', employeeId: 'E-1', entryType: 'office_visit', date: '2026-12-10', start: '11:30', end: '12:00', breakMin: 0, status: 'planned' },
        { id: 'W-2', employeeId: 'E-1', entryType: 'office_visit', date: '2026-12-10', start: '14:00', end: '14:30', breakMin: 0, status: 'cancelled' },
      ],
    })
    const plan = employeeDayPlan(db, employee, '2026-12-10')
    expect(plan.stops.map((stop) => stop.kind)).toEqual(['appointment', 'office_visit'])
    expect(plan.workMinutes).toBe(180 + 20 + 30)
    expect(plan.commuteMin).toBe(15 + 20)
  })

  it('places the derived lunch break in the first long-enough gap once the day exceeds 6 h', () => {
    const db = fixtureDb({
      employees: [employee],
      properties,
      appointments: [
        fixtureAppointment('A-1', 'P-E', '2026-12-10', '08:00', 180, ['E-1']),
        fixtureAppointment('A-2', 'P-E', '2026-12-10', '12:00', 180, ['E-1']),
      ],
    })
    const plan = employeeDayPlan(db, employee, '2026-12-10')
    expect(plan.workMinutes).toBe(375)
    expect(plan.lunchBreak).toEqual({ startMin: 11 * 60 + 15, endMin: 11 * 60 + 45 })
    expect(plan.workdaySpanMin).toBe(420)
  })

  it('ignores cancelled appointments and applies assignment overlays', () => {
    const db = fixtureDb({
      employees: [employee],
      properties,
      appointments: [
        fixtureAppointment('A-1', 'P-E', '2026-12-10', '08:00', 180, ['E-1'], { status: 'cancelled' }),
        fixtureAppointment('A-2', 'P-E', '2026-12-11', '08:00', 120, []),
      ],
    })
    expect(employeeDayPlan(db, employee, '2026-12-10').stops).toEqual([])
    expect(weekWorkMinutes(db, employee, '2026-12-10', new Map([['A-2', ['E-1']]]))).toBe(120)
  })
})
