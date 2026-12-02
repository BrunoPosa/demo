import { describe, expect, it } from 'vitest'
import { createSeedDatabase } from '@/data/seed'
import { fromMinutes, toMinutes, type ClockTime, type IsoDate } from '../date-time'
import type { Database, Employee } from '../model'
import { fixtureAppointment, fixtureDb, fixtureEmployee, fixtureProperty } from '../test-fixtures'
import { checkAssignment } from './constraints'
import { planRecovery, rankCandidates, vacatedOverlay } from './planner'
import { scoreCandidate, type FactorKey } from './scoring'

const THU: IsoDate = '2026-12-10'

function firstNames(db: Database, ids: string[]): string[] {
  return ids.map((id) => db.employees.find((employee) => employee.id === id)?.firstName ?? id)
}

function rawOf(score: { factors: { key: FactorKey; raw: number }[] }, key: FactorKey): number {
  return score.factors.find((factor) => factor.key === key)?.raw ?? Number.NaN
}

describe('Anna’s Thursday recovery', () => {
  const db = createSeedDatabase()
  const annaThursday = db.appointments.filter((appointment) => appointment.date === THU && appointment.assignedEmployeeIds.includes('E-01'))
  const ids = annaThursday.map((appointment) => appointment.id)
  const plan = planRecovery(db, ids, 'E-01', {})
  const [forA, forB] = plan.candidates

  it('ranks Mika then Laura for Customer A with the documented scores', () => {
    expect(firstNames(db, forA.ranked.map((candidate) => candidate.employeeId))).toEqual(['Mika', 'Laura'])
    expect(forA.ranked.map((candidate) => candidate.score.total)).toEqual([87.5, 39.5])
    const mika = forA.ranked[0].score
    expect(mika.factors.map((factor) => [factor.key, factor.raw, factor.points])).toEqual([
      ['familiarity', 100, 30],
      ['disruption', 70, 17.5],
      ['travel', 75, 15],
      ['capacity', 100, 15],
      ['preference', 100, 10],
    ])
    expect(mika.factors[0].explanation).toBe('The customer’s preferred substitute')
    expect(forA.ranked[1].warnings.map((warning) => warning.rule)).toEqual(['outside_area'])
  })

  it('ranks Sofia above Juha for Customer B; Juha pays a 45-min cross-town detour', () => {
    expect(firstNames(db, forB.ranked.map((candidate) => candidate.employeeId))).toEqual(['Sofia', 'Juha'])
    expect(forB.ranked.map((candidate) => candidate.score.total)).toEqual([77, 47.5])
    expect(forB.ranked[0].score.factors[0].explanation).toBe('Visited once (Thu 3 Dec)')
    expect(forB.ranked[1].score.factors.find((factor) => factor.key === 'travel')?.explanation).toBe('45 min additional travel')
  })

  it('explains the infeasible candidates, naming the pet and Laura’s hours', () => {
    const reasonsFor = (entry: typeof forA, firstName: string) =>
      entry.infeasible.find((candidate) => firstNames(db, [candidate.employeeId])[0] === firstName)?.violations.map((finding) => finding.message)
    expect(reasonsFor(forA, 'Elina')).toContain('Allergic to cats (property has 2 cats)')
    expect(reasonsFor(forB, 'Laura')).toEqual(['Available only until 13:00 on Thursdays'])
    expect(reasonsFor(forB, 'Mika')?.[0]).toMatch(/^Overlaps own job at .+ 13:00–16:00$/)
    expect(forA.infeasible.some((candidate) => candidate.employeeId === 'E-01')).toBe(false)
  })

  it('splits the plan: Mika takes Customer A, Sofia takes Customer B', () => {
    expect(plan.items.map((item) => [item.kind, item.kind === 'unresolved' ? undefined : firstNames(db, [item.employeeId])[0]])).toEqual([
      ['assigned', 'Mika'],
      ['assigned', 'Sofia'],
    ])
    expect(plan.items.every((item) => item.kind === 'assigned' && item.decision === 'recommended' && item.violations.length === 0)).toBe(true)
  })

  it('flags Mika when the supervisor forces him onto Customer B too', () => {
    const forced = planRecovery(db, ids, 'E-01', { [ids[1]]: { kind: 'override', employeeId: 'E-02', reason: 'Customer insisted' } })
    const itemB = forced.items[1]
    expect(itemB.kind).toBe('override')
    expect(itemB.kind === 'override' && itemB.violations.map((finding) => finding.rule)).toContain('overlap')
  })

  it('revalidates when a supervisor picks Juha for B, and leaves A with Mika', () => {
    const substituted = planRecovery(db, ids, 'E-01', { [ids[1]]: { kind: 'employee', employeeId: 'E-05' } })
    expect(substituted.items.map((item) => item.kind === 'assigned' && [firstNames(db, [item.employeeId])[0], item.decision, item.violations.length])).toEqual([
      ['Mika', 'recommended', 0],
      ['Juha', 'substituted', 0],
    ])
  })

  it('honours “leave unresolved”', () => {
    const leftOpen = planRecovery(db, ids, 'E-01', { [ids[0]]: { kind: 'unresolved' } })
    expect(leftOpen.items[0]).toMatchObject({ kind: 'unresolved', isSupervisorChoice: true })
    expect(leftOpen.overlay.get(ids[0])).toEqual([])
  })

  it('is deterministic', () => {
    expect(planRecovery(createSeedDatabase(), ids, 'E-01', {})).toEqual(plan)
  })
})

describe('Wednesday window-cleaning case', () => {
  it('leaves the job unresolved and says why', () => {
    const db = createSeedDatabase()
    const windowJob = db.appointments.find((appointment) => appointment.date === '2026-12-09' && appointment.assignedEmployeeIds.includes('E-07'))
    if (!windowJob) throw new Error('missing window job')
    const plan = planRecovery(db, [windowJob.id], 'E-07', {})
    expect(plan.candidates[0].ranked).toEqual([])
    expect(plan.items).toEqual([
      {
        kind: 'unresolved',
        appointmentId: windowJob.id,
        isSupervisorChoice: false,
        reason: 'No feasible replacement: 8 missing window cleaning skill, 1 already booked at that time',
      },
    ])
  })
})

describe('combined plan mechanics', () => {
  const properties = [fixtureProperty('P-E', 'espoo-tapiola')]

  it('gives back-to-back jobs to different people when the best one cannot do both', () => {
    const absent = fixtureEmployee({ id: 'E-0' })
    const best = fixtureEmployee({ id: 'E-1', familiarPropertyIds: ['P-E'] })
    const other = fixtureEmployee({ id: 'E-2' })
    const first = fixtureAppointment('A-1', 'P-E', THU, '08:00', 180, ['E-0'])
    const second = fixtureAppointment('A-2', 'P-E', THU, '11:00', 180, ['E-0'])
    const db = fixtureDb({ employees: [absent, best, other], properties, appointments: [first, second] })
    const plan = planRecovery(db, ['A-2', 'A-1'], 'E-0', {})
    expect(plan.candidates.map((entry) => entry.ranked[0].employeeId)).toEqual(['E-1', 'E-1'])
    expect(plan.items.map((item) => item.kind === 'assigned' && item.employeeId)).toEqual(['E-1', 'E-2'])
  })

  it('fills only the absent employee’s seat of a pair job', () => {
    const employees = ['E-0', 'E-1', 'E-2'].map((id) => fixtureEmployee({ id }))
    const pair = fixtureAppointment('A-1', 'P-E', THU, '09:00', 240, ['E-0', 'E-1'], { requiredStaff: 2, serviceType: 'move_out' })
    const db = fixtureDb({ employees, properties, appointments: [pair] })
    const plan = planRecovery(db, ['A-1'], 'E-0', {})
    expect(plan.candidates[0].ranked.map((candidate) => candidate.employeeId)).toEqual(['E-2'])
    expect(plan.overlay.get('A-1')).toEqual(['E-1', 'E-2'])
  })

  it('marks a job unresolved when its top three are all taken by earlier jobs', () => {
    const employees = ['E-0', 'E-1'].map((id) => fixtureEmployee({ id }))
    const first = fixtureAppointment('A-1', 'P-E', THU, '08:00', 180, ['E-0'])
    const second = fixtureAppointment('A-2', 'P-E', THU, '09:00', 180, ['E-0'])
    const db = fixtureDb({ employees, properties, appointments: [first, second] })
    const plan = planRecovery(db, ['A-1', 'A-2'], 'E-0', {})
    expect(plan.items[1]).toMatchObject({ kind: 'unresolved', reason: 'Every suitable cleaner is already needed for an earlier job in this recovery' })
  })

  it('breaks score ties by familiarity, then employee ID', () => {
    const absent = fixtureEmployee({ id: 'E-0' })
    const target = fixtureAppointment('A-1', 'P-E', THU, '09:00', 120, ['E-0'])
    const twins = ['E-3', 'E-2', 'E-1'].map((id) => fixtureEmployee({ id }))
    const db = fixtureDb({ employees: [absent, ...twins], properties, appointments: [target] })
    expect(rankCandidates(db, target, vacatedOverlay(db, ['A-1'], 'E-0'), ['E-0']).ranked.map((candidate) => candidate.employeeId)).toEqual(['E-1', 'E-2', 'E-3'])
  })
})

describe('scoring factors', () => {
  const home = fixtureProperty('P-E', 'espoo-tapiola')

  function scoreWith(options: { employee?: Partial<Employee>; existing?: [ClockTime, number][]; start?: ClockTime; durationMin?: number; area?: 'espoo-tapiola' | 'helsinki-keskusta' | 'vantaa-tikkurila' }) {
    const employee = fixtureEmployee({ id: 'E-1', availability: { thu: { start: '06:00', end: '20:00' } }, ...options.employee })
    const property = fixtureProperty('P-T', options.area ?? 'espoo-tapiola')
    const existing = (options.existing ?? []).map(([start, durationMin], index) => fixtureAppointment(`A-${index}`, 'P-E', THU, start, durationMin, ['E-1']))
    const target = fixtureAppointment('A-T', 'P-T', THU, options.start ?? '12:00', options.durationMin ?? 60)
    const db = fixtureDb({ employees: [employee], properties: [home, property], appointments: [...existing, target] })
    const check = checkAssignment(db, target, employee)
    expect(check.violations).toEqual([])
    return scoreCandidate(db, target, employee, check)
  }

  it.each([
    [60, 100],
    [59, 70],
    [30, 70],
    [29, 40],
    [10, 40],
    [9, 10],
  ])('disruption: smallest slack %i min → %i', (slackMin, expected) => {
    const start = fromMinutes(toMinutes('09:00') + 15 + slackMin)
    expect(rawOf(scoreWith({ existing: [['08:00', 60]], start }), 'disruption')).toBe(expected)
  })

  it('subtracts 20 disruption for a third job in a day spanning over 6 h', () => {
    const score = scoreWith({ existing: [['08:00', 120], ['11:00', 120]], start: '14:15', durationMin: 60 })
    expect(rawOf(score, 'disruption')).toBe(80)
    const shortDay = scoreWith({ existing: [['08:00', 60], ['09:15', 60]], start: '10:30', durationMin: 60 })
    expect(rawOf(shortDay, 'disruption')).toBe(10)
  })

  it('scores additional travel, not total travel, and floors at 0', () => {
    expect(rawOf(scoreWith({ existing: [['08:00', 60]] }), 'travel')).toBe(75)
    expect(rawOf(scoreWith({ area: 'helsinki-keskusta' }), 'travel')).toBe(0)
    expect(rawOf(scoreWith({ existing: [['08:00', 60]], area: 'vantaa-tikkurila' }), 'travel')).toBe(0)
  })

  it('drops capacity to 30 above 8 h', () => {
    expect(rawOf(scoreWith({ existing: [['06:00', 345]], start: '12:30', durationMin: 120 }), 'capacity')).toBe(100)
    expect(rawOf(scoreWith({ existing: [['06:00', 346]], start: '12:31', durationMin: 120 }), 'capacity')).toBe(30)
  })

  it('floors preference at 0 when over 40 h and outside preferred areas', () => {
    const weekly = { type: 'full_time' as const, weeklyHours: 37.5, arrangement: 'fixed_weekly' as const, validFrom: '2020-01-01' as const }
    expect(rawOf(scoreWith({ employee: { contract: weekly } }), 'preference')).toBe(100)
    const outside = scoreWith({ employee: { contract: weekly, serviceAreas: ['helsinki-keskusta'], petAversions: ['dog'] }, existing: [] })
    expect(rawOf(outside, 'preference')).toBe(70)
    const tired = scoreWith({ employee: { contract: { ...weekly, weeklyHours: 1 }, serviceAreas: ['helsinki-keskusta'] }, existing: [['06:00', 300]], start: '13:00', durationMin: 120 })
    expect(rawOf(tired, 'preference')).toBe(20)
  })

  it('floors preference at 0 when the week passes 40 h outside preferred areas', () => {
    const employee = fixtureEmployee({ id: 'E-1', serviceAreas: ['helsinki-keskusta'] })
    const days: IsoDate[] = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-11']
    const existing = days.map((date, index) => fixtureAppointment(`A-${index}`, 'P-E', date, '08:00', 600, ['E-1']))
    const target = fixtureAppointment('A-T', 'P-E', THU, '09:00', 120)
    const db = fixtureDb({ employees: [employee], properties: [home], appointments: [...existing, target] })
    const check = checkAssignment(db, target, employee)
    expect(check.violations).toEqual([])
    const preference = scoreCandidate(db, target, employee, check).factors.find((factor) => factor.key === 'preference')
    expect(preference?.raw).toBe(0)
    expect(preference?.explanation).toContain('floored at 0')
  })
})
