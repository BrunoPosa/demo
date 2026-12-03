import { describe, expect, it } from 'vitest'
import { createSeedDatabase, DEMO_NOW, DEMO_WEEK_START, SUPERVISOR_NAME } from '@/data/seed'
import { approveRecovery, reportAbsence, startReplacement, type CommandResult } from '@/domain/commands/recovery'
import type { CommandContext, Database } from '@/domain/model'
import { buildWeekSchedule } from './week-schedule'

const ctx: CommandContext = { now: DEMO_NOW, user: { name: SUPERVISOR_NAME } }

function expectOk(result: CommandResult): { db: Database; recoveryId?: string } {
  if (!result.ok) throw new Error(result.error)
  return result
}

function rowOf(schedule: ReturnType<typeof buildWeekSchedule>, firstName: string) {
  const row = schedule.rows.find((candidate) => candidate.employee.firstName === firstName)
  if (!row) throw new Error(`No row for ${firstName}`)
  return row
}

function dayOf(row: ReturnType<typeof rowOf>, date: string) {
  const day = row.days.find((candidate) => candidate.date === date)
  if (!day) throw new Error(`No ${date} in row`)
  return day
}

describe('buildWeekSchedule', () => {
  it('covers Monday to Sunday of the demo week with a row per employee', () => {
    const schedule = buildWeekSchedule(createSeedDatabase(), DEMO_WEEK_START)

    expect(schedule.dates).toEqual(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'])
    expect(schedule.rows).toHaveLength(10)
    expect(schedule.unresolvedCountByDate['2026-12-10']).toBe(0)
  })

  it('puts Anna’s two Thursday scenario jobs in her row in start order', () => {
    const thursday = dayOf(rowOf(buildWeekSchedule(createSeedDatabase(), DEMO_WEEK_START), 'Anna'), '2026-12-10')

    expect(thursday.blocks.map((block) => [block.appointment.start, block.context.customerName, block.state])).toEqual([
      ['08:30', 'Hannele Rantanen', 'assigned'],
      ['12:15', 'Olli Saarinen', 'assigned'],
    ])
    expect(thursday.absence).toBeUndefined()
  })

  it('shows Anna’s Thursday jobs as conflicts on her shaded day while she is absent', () => {
    const { db } = expectOk(reportAbsence(createSeedDatabase(), { employeeId: 'E-01', startDate: '2026-12-10', endDate: '2026-12-10', reason: 'sick_leave' }, ctx))
    const thursday = dayOf(rowOf(buildWeekSchedule(db, DEMO_WEEK_START), 'Anna'), '2026-12-10')

    expect(thursday.blocks.map((block) => block.state)).toEqual(['conflict', 'conflict'])
    expect(thursday.absence).toEqual({ label: 'Sick leave', isPartialDay: false })
  })

  it('keeps the unresolved Wednesday window job in Ville’s row and counts it on the day', () => {
    const { db, recoveryId = '' } = expectOk(
      reportAbsence(createSeedDatabase(), { employeeId: 'E-07', startDate: '2026-12-09', endDate: '2026-12-09', reason: 'sick_leave' }, ctx),
    )
    const approved = expectOk(approveRecovery(db, { recoveryId }, ctx)).db
    const schedule = buildWeekSchedule(approved, DEMO_WEEK_START)
    const wednesday = dayOf(rowOf(schedule, 'Ville'), '2026-12-09')

    expect(wednesday.blocks).toEqual([
      expect.objectContaining({ state: 'unresolved', originalNames: ['Ville Lindholm'] }),
    ])
    expect(wednesday.blocks[0].appointment.serviceType).toBe('window')
    expect(wednesday.officeVisits).toEqual([])
    expect(schedule.unresolvedCountByDate['2026-12-09']).toBe(1)
    expect(schedule.unresolvedCountByDate['2026-12-10']).toBe(0)
  })

  it('keeps the window job in Ville’s row after a follow-up also leaves it unresolved', () => {
    const { db, recoveryId = '' } = expectOk(
      reportAbsence(createSeedDatabase(), { employeeId: 'E-07', startDate: '2026-12-09', endDate: '2026-12-09', reason: 'sick_leave' }, ctx),
    )
    const approved = expectOk(approveRecovery(db, { recoveryId }, ctx)).db
    const windowJobId = approved.scheduleChanges[0].appointmentId
    const { db: started, recoveryId: followUpId = '' } = expectOk(startReplacement(approved, { appointmentId: windowJobId }, ctx))
    const stillUnresolved = expectOk(approveRecovery(started, { recoveryId: followUpId }, ctx)).db
    const wednesday = dayOf(rowOf(buildWeekSchedule(stillUnresolved, DEMO_WEEK_START), 'Ville'), '2026-12-09')

    expect(wednesday.blocks).toEqual([expect.objectContaining({ state: 'unresolved', originalNames: ['Ville Lindholm'] })])
  })

  it('moves a reassigned job to the new cleaner’s row with its original cleaner', () => {
    const { db, recoveryId = '' } = expectOk(
      reportAbsence(createSeedDatabase(), { employeeId: 'E-01', startDate: '2026-12-10', endDate: '2026-12-10', reason: 'sick_leave' }, ctx),
    )
    const schedule = buildWeekSchedule(expectOk(approveRecovery(db, { recoveryId }, ctx)).db, DEMO_WEEK_START)

    expect(dayOf(rowOf(schedule, 'Anna'), '2026-12-10').blocks).toEqual([])
    expect(dayOf(rowOf(schedule, 'Mika'), '2026-12-10').blocks.map((block) => [block.appointment.start, block.state, block.originalNames])).toEqual([
      ['08:30', 'reassigned', ['Anna Virtanen']],
      ['13:00', 'assigned', []],
    ])
  })

  it('shades Kaisa’s vacation on Thursday and Friday only', () => {
    const kaisa = rowOf(buildWeekSchedule(createSeedDatabase(), DEMO_WEEK_START), 'Kaisa')

    expect(kaisa.days.map((day) => day.absence?.label ?? null)).toEqual([null, null, null, 'Vacation', 'Vacation', null, null])
  })

  it('labels a partial-day absence with its window', () => {
    const { db } = expectOk(
      reportAbsence(createSeedDatabase(), { employeeId: 'E-01', startDate: '2026-12-10', startTime: '12:00', endDate: '2026-12-10', endTime: '17:00', reason: 'personal_leave' }, ctx),
    )
    const thursday = dayOf(rowOf(buildWeekSchedule(db, DEMO_WEEK_START), 'Anna'), '2026-12-10')

    expect(thursday.absence).toEqual({ label: 'Personal leave 12:00–17:00', isPartialDay: true })
    expect(thursday.blocks.map((block) => block.state)).toEqual(['assigned', 'conflict'])
  })

  it('lists planned office visits and drops cancelled appointments', () => {
    const seed = createSeedDatabase()
    const db: Database = {
      ...seed,
      appointments: seed.appointments.map((appointment) => (appointment.id === 'A-039' ? { ...appointment, status: 'cancelled' } : appointment)),
    }
    const schedule = buildWeekSchedule(db, DEMO_WEEK_START)

    expect(dayOf(rowOf(schedule, 'Juha'), '2026-12-07').officeVisits.map((visit) => visit.start)).toEqual(['11:30'])
    expect(dayOf(rowOf(schedule, 'Anna'), '2026-12-07').blocks.map((block) => block.appointment.start)).toEqual(['12:30'])
  })
})
