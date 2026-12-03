import { describe, expect, it } from 'vitest'
import { createSeedDatabase, DEMO_NOW, SUPERVISOR_NAME } from '@/data/seed'
import { attentionItems } from './attention'
import { activeDraft, approveRecovery, reportAbsence, updateDraft, type CommandResult } from './commands/recovery'
import type { CommandContext, Database } from './model'

const ctx: CommandContext = { now: DEMO_NOW, user: { name: SUPERVISOR_NAME } }

function expectOk(result: CommandResult): { db: Database; recoveryId?: string } {
  if (!result.ok) throw new Error(result.error)
  return result
}

function reportAnna(db = createSeedDatabase()) {
  return expectOk(reportAbsence(db, { employeeId: 'E-01', startDate: '2026-12-10', endDate: '2026-12-10', reason: 'sick_leave' }, ctx))
}

function approvedVille() {
  const { db, recoveryId = '' } = expectOk(
    reportAbsence(createSeedDatabase(), { employeeId: 'E-07', startDate: '2026-12-09', endDate: '2026-12-09', reason: 'sick_leave' }, ctx),
  )
  return expectOk(approveRecovery(db, { recoveryId }, ctx)).db
}

function unassign(db: Database, appointmentId: string): Database {
  return {
    ...db,
    appointments: db.appointments.map((appointment) =>
      appointment.id === appointmentId ? { ...appointment, assignedEmployeeIds: [] } : appointment,
    ),
  }
}

function findAppointment(db: Database, date: string, start: string) {
  const appointment = db.appointments.find((candidate) => candidate.date === date && candidate.start === start)
  if (!appointment) throw new Error(`No appointment on ${date} at ${start}`)
  return appointment
}

describe('attentionItems', () => {
  it('finds nothing in the untouched seed', () => {
    expect(attentionItems(createSeedDatabase())).toEqual([])
  })

  it('flags each of Anna’s Thursday jobs while she is absent and unrecovered', () => {
    const { db } = reportAnna()

    expect(attentionItems(db)).toEqual([
      {
        appointmentId: expect.any(String),
        date: '2026-12-10',
        start: '08:30',
        kind: 'absent_assignee',
        end: '11:30',
        customerName: 'Hannele Rantanen',
        explanation: 'Assigned to Anna Virtanen, who is absent (Sick leave, Thu 10 Dec).',
        canFindReplacement: true,
      },
      {
        appointmentId: expect.any(String),
        date: '2026-12-10',
        start: '12:15',
        kind: 'absent_assignee',
        end: '15:15',
        customerName: 'Olli Saarinen',
        explanation: 'Assigned to Anna Virtanen, who is absent (Sick leave, Thu 10 Dec).',
        canFindReplacement: true,
      },
    ])
  })

  it('keeps the Wednesday window job as one unresolved item after approval', () => {
    const items = attentionItems(approvedVille())

    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ date: '2026-12-09', kind: 'unresolved', canFindReplacement: true })
    expect(items[0].explanation).toBe(
      'Unresolved: originally Ville Lindholm. No feasible replacement: 8 missing window cleaning skill, 1 already booked at that time.',
    )
  })

  it('lists an approved manual override with its reason and broken rules', () => {
    const { db, recoveryId = '' } = reportAnna()
    const [, customerB] = activeDraft(db)?.appointmentIds ?? []
    const overridden = expectOk(
      updateDraft(db, { recoveryId, appointmentId: customerB, decision: { kind: 'override', employeeId: 'E-04', reason: 'Laura agreed to stay late' } }, ctx),
    ).db
    const approved = expectOk(approveRecovery(overridden, { recoveryId }, ctx)).db

    expect(attentionItems(approved)).toEqual([
      expect.objectContaining({
        appointmentId: customerB,
        kind: 'override',
        explanation: 'Manual override: Laura agreed to stay late. Breaks: Available only until 13:00 on Thursdays.',
        canFindReplacement: false,
      }),
    ])
  })

  it('orders by date, then unresolved before absent assignee before override, then start time', () => {
    const { db: withAnnaAbsent } = reportAnna(approvedVille())
    const lateThursday = findAppointment(withAnnaAbsent, '2026-12-10', '13:00')
    const db = unassign(withAnnaAbsent, lateThursday.id)

    expect(attentionItems(db).map((item) => [item.date, item.kind, item.start])).toEqual([
      ['2026-12-09', 'unresolved', '10:00'],
      ['2026-12-10', 'unresolved', '13:00'],
      ['2026-12-10', 'absent_assignee', '08:30'],
      ['2026-12-10', 'absent_assignee', '12:15'],
    ])
  })

  it('explains an understaffed appointment that has no recovery behind it', () => {
    const seed = createSeedDatabase()
    const appointment = findAppointment(seed, '2026-12-10', '13:00')

    const [item] = attentionItems(unassign(seed, appointment.id))
    expect(item.explanation).toBe('Unresolved: needs 1 cleaner, none assigned.')
    expect(item.canFindReplacement).toBe(false)
  })

  it('skips cancelled appointments', () => {
    const { db } = reportAnna()
    const cancelled: Database = {
      ...db,
      appointments: db.appointments.map((appointment) => (appointment.date === '2026-12-10' ? { ...appointment, status: 'cancelled' } : appointment)),
    }

    expect(attentionItems(cancelled)).toEqual([])
  })

  it('skips completed work, which no recovery can change', () => {
    const { db } = expectOk(
      reportAbsence(createSeedDatabase(), { employeeId: 'E-01', startDate: '2026-11-30', endDate: '2026-12-03', reason: 'sick_leave' }, ctx),
    )
    const annaCompleted = db.appointments.filter(
      (appointment) => appointment.status === 'completed' && appointment.assignedEmployeeIds.includes('E-01'),
    )

    expect(annaCompleted.length).toBeGreaterThan(0)
    expect(attentionItems(db)).toEqual([])
  })
})
