import { describe, expect, it } from 'vitest'
import { activeDraft, approveRecovery, planForRecovery, reportAbsence, startReplacement, updateDraft, type CommandResult } from '@/domain/commands/recovery'
import type { CommandContext, Customer, Database, RecoveryDecision } from '@/domain/model'
import { FIXTURE_TIMESTAMP, fixtureAppointment, fixtureDb, fixtureEmployee, fixtureProperty } from '@/domain/test-fixtures'
import { buildRecoveryTimeline } from './recovery-timeline'

const ctx: CommandContext = { now: FIXTURE_TIMESTAMP, user: { name: 'Supervisor' } }
const DAY = '2026-12-10'

function customer(id: string, name: string): Customer {
  return { id, name, status: 'active', createdAt: FIXTURE_TIMESTAMP, updatedAt: FIXTURE_TIMESTAMP }
}

function expectOk(result: CommandResult): Database {
  if (!result.ok) throw new Error(result.error)
  return result.db
}

/** Absent Aaro has one job; Bea is free after her morning job; Cai is busy all afternoon; Dan has left. */
function withAaroAbsent(): Database {
  const properties = ['P1', 'P2', 'P3', 'P4'].map((id) => fixtureProperty(id, 'espoo-tapiola'))
  const db = fixtureDb({
    customers: [customer('C-P1', 'Affected Oy'), customer('C-P2', 'Bea Morning'), customer('C-P3', 'Cai Afternoon'), customer('C-P4', 'Other Day')],
    properties,
    employees: [
      fixtureEmployee({ id: 'AARO', firstName: 'Aaro' }),
      fixtureEmployee({ id: 'BEA', firstName: 'Bea' }),
      fixtureEmployee({ id: 'CAI', firstName: 'Cai' }),
      fixtureEmployee({ id: 'DAN', firstName: 'Dan', employmentStatus: 'inactive' }),
    ],
    appointments: [
      fixtureAppointment('A-AFFECTED', 'P1', DAY, '12:00', 120, ['AARO']),
      fixtureAppointment('A-BEA', 'P2', DAY, '08:00', 120, ['BEA']),
      fixtureAppointment('A-CAI', 'P3', DAY, '11:00', 240, ['CAI']),
      fixtureAppointment('A-OTHER-DAY', 'P4', '2026-12-11', '06:00', 120, ['BEA']),
    ],
  })
  return expectOk(reportAbsence(db, { employeeId: 'AARO', startDate: DAY, endDate: DAY, reason: 'sick_leave' }, ctx))
}

function timelineAfter(db: Database, decision?: RecoveryDecision) {
  const draft = activeDraft(db)
  if (!draft) throw new Error('No draft')
  const decided = decision
    ? expectOk(updateDraft(db, { recoveryId: draft.id, appointmentId: 'A-AFFECTED', decision }, ctx))
    : db
  const recovery = activeDraft(decided)
  const plan = recovery && planForRecovery(decided, recovery)
  if (!recovery || !plan) throw new Error('No plan')
  return buildRecoveryTimeline(decided, recovery, plan, DAY)
}

function blocksOf(timeline: ReturnType<typeof buildRecoveryTimeline>, employeeId: string) {
  const row = timeline.rows.find((candidate) => candidate.employeeId === employeeId)
  if (!row) throw new Error(`No row for ${employeeId}`)
  return row.blocks.map((block) => [block.appointmentId, block.kind])
}

describe('buildRecoveryTimeline', () => {
  it('has a row for every active employee and marks the absent one', () => {
    const timeline = timelineAfter(withAaroAbsent())

    expect(timeline.rows.map((row) => [row.employeeName, row.absenceLabel])).toEqual([
      ['Aaro Test', 'Sick leave'],
      ['Bea Test', undefined],
      ['Cai Test', undefined],
    ])
  })

  it('keeps the affected job in the absent row and draws the proposal in the new cleaner’s row', () => {
    const timeline = timelineAfter(withAaroAbsent())

    expect(blocksOf(timeline, 'AARO')).toEqual([['A-AFFECTED', 'affected']])
    expect(blocksOf(timeline, 'BEA')).toEqual([
      ['A-BEA', 'existing'],
      ['A-AFFECTED', 'proposed'],
    ])
    expect(blocksOf(timeline, 'CAI')).toEqual([['A-CAI', 'existing']])
  })

  it('gives each block its time and customer', () => {
    const proposal = timelineAfter(withAaroAbsent())
      .rows.flatMap((row) => row.blocks)
      .find((block) => block.kind === 'proposed')

    expect(proposal).toEqual({ appointmentId: 'A-AFFECTED', startMin: 12 * 60, endMin: 14 * 60, customerName: 'Affected Oy', kind: 'proposed' })
  })

  it('shows an unresolved job only in the absent row', () => {
    const timeline = timelineAfter(withAaroAbsent(), { kind: 'unresolved' })

    expect(blocksOf(timeline, 'AARO')).toEqual([['A-AFFECTED', 'unresolved']])
    expect(blocksOf(timeline, 'BEA')).toEqual([['A-BEA', 'existing']])
  })

  it('keeps a follow-up’s job in the absent row after an earlier recovery removed them from it', () => {
    const db = withAaroAbsent()
    const firstRecovery = activeDraft(db)
    if (!firstRecovery) throw new Error('No draft')
    const leftUnresolved = expectOk(updateDraft(db, { recoveryId: firstRecovery.id, appointmentId: 'A-AFFECTED', decision: { kind: 'unresolved' } }, ctx))
    const approved = expectOk(approveRecovery(leftUnresolved, { recoveryId: firstRecovery.id }, ctx))
    const followUp = expectOk(startReplacement(approved, { appointmentId: 'A-AFFECTED' }, ctx))

    expect(blocksOf(timelineAfter(followUp, { kind: 'unresolved' }), 'AARO')).toEqual([['A-AFFECTED', 'unresolved']])
    expect(blocksOf(timelineAfter(followUp), 'AARO')).toEqual([['A-AFFECTED', 'affected']])
  })

  it('draws a manual override as a conflicting proposal', () => {
    const timeline = timelineAfter(withAaroAbsent(), { kind: 'override', employeeId: 'CAI', reason: 'Customer insisted' })

    expect(blocksOf(timeline, 'CAI')).toEqual([
      ['A-CAI', 'existing'],
      ['A-AFFECTED', 'proposed_conflict'],
    ])
    expect(blocksOf(timeline, 'BEA')).toEqual([['A-BEA', 'existing']])
  })

  it('spans at least 07:00–18:00 and widens to whole hours around the day’s jobs', () => {
    const timeline = timelineAfter(withAaroAbsent())
    expect([timeline.startMin, timeline.endMin]).toEqual([7 * 60, 18 * 60])

    const early = withAaroAbsent()
    const shifted: Database = {
      ...early,
      appointments: early.appointments.map((appointment) =>
        appointment.id === 'A-BEA' ? { ...appointment, start: '06:30' } : appointment.id === 'A-CAI' ? { ...appointment, start: '15:15' } : appointment,
      ),
    }
    expect(timelineAfter(shifted)).toMatchObject({ startMin: 6 * 60, endMin: 20 * 60 })
  })
})
