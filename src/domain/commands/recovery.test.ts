import { describe, expect, it } from 'vitest'
import { createSeedDatabase, DEMO_NOW, SUPERVISOR_NAME } from '@/data/seed'
import { appointmentState, originalAssignment } from '../appointment-state'
import type { Absence, CommandContext, Database } from '../model'
import { attentionItems } from '../attention'
import { deleteCustomer, deleteEmployee, deleteEmployeeImpact } from './delete'
import {
  activeDraft,
  appointmentsAffectedBy,
  approveRecovery,
  discardRecovery,
  planForRecovery,
  replacementLink,
  reportAbsence,
  startReplacement,
  updateDraft,
  type CommandResult,
} from './recovery'

const ctx: CommandContext = { now: DEMO_NOW, user: { name: SUPERVISOR_NAME } }

function expectOk(result: CommandResult): { db: Database; recoveryId?: string } {
  if (!result.ok) throw new Error(result.error)
  return result
}

function reportAnna(db = createSeedDatabase()) {
  return expectOk(reportAbsence(db, { employeeId: 'E-01', startDate: '2026-12-10', endDate: '2026-12-10', reason: 'sick_leave' }, ctx))
}

function reportVille(db = createSeedDatabase()) {
  return expectOk(reportAbsence(db, { employeeId: 'E-07', startDate: '2026-12-09', endDate: '2026-12-09', reason: 'sick_leave' }, ctx))
}

function stateOf(db: Database, appointmentId: string) {
  const appointment = db.appointments.find((candidate) => candidate.id === appointmentId)
  if (!appointment) throw new Error(appointmentId)
  return appointmentState(appointment, db)
}

describe('appointmentsAffectedBy', () => {
  it('previews the scheduled jobs an absence would touch, in start order', () => {
    const affected = appointmentsAffectedBy(createSeedDatabase(), { employeeId: 'E-01', startDate: '2026-12-10', endDate: '2026-12-10' })

    expect(affected.map((appointment) => appointment.start)).toEqual(['08:30', '12:15'])
  })

  it('leaves out jobs outside the absence hours', () => {
    const affected = appointmentsAffectedBy(createSeedDatabase(), {
      employeeId: 'E-01',
      startDate: '2026-12-10',
      startTime: '12:00',
      endDate: '2026-12-10',
      endTime: '17:00',
    })

    expect(affected.map((appointment) => appointment.start)).toEqual(['12:15'])
  })
})

describe('reportAbsence', () => {
  it('saves the absence and opens a draft for exactly the overlapping appointments', () => {
    const { db, recoveryId } = reportAnna()
    const draft = activeDraft(db)
    expect(recoveryId).toBe('R-001')
    expect(db.absences.at(-1)).toMatchObject({ id: 'AB-002', employeeId: 'E-01', status: 'reported', createdBy: SUPERVISOR_NAME })
    expect(draft?.appointmentIds).toHaveLength(2)
    expect(draft?.snapshot).toEqual({ absentEmployeeName: 'Anna Virtanen', absenceLabel: 'Sick leave, Thu 10 Dec' })
    expect(draft?.events.map((event) => event.kind)).toEqual(['absence_registered', 'appointments_identified', 'recommendations_generated'])
    expect(draft?.events[2].text).toBe('Recommendations generated: 2 proposed, 0 unresolved')
  })

  it('shows the absent employee’s appointments as conflicts until approval', () => {
    const { db } = reportAnna()
    for (const id of activeDraft(db)?.appointmentIds ?? []) expect(stateOf(db, id)).toBe('conflict')
  })

  it('only affects appointments overlapping a partial-day absence', () => {
    const { db } = expectOk(
      reportAbsence(createSeedDatabase(), { employeeId: 'E-01', startDate: '2026-12-10', startTime: '12:00', endDate: '2026-12-10', endTime: '17:00', reason: 'personal_leave' }, ctx),
    )
    const affected = activeDraft(db)?.appointmentIds.map((id) => db.appointments.find((appointment) => appointment.id === id)?.start)
    expect(affected).toEqual(['12:15'])
  })

  it('groups a multi-day absence into one recovery', () => {
    const { db } = expectOk(reportAbsence(createSeedDatabase(), { employeeId: 'E-01', startDate: '2026-12-09', endDate: '2026-12-11', reason: 'sick_leave' }, ctx))
    expect(db.recoveries).toHaveLength(1)
    expect(activeDraft(db)?.events[1].text).toBe('4 affected appointments identified over 3 days')
  })

  it('cancels the absent employee’s office visit', () => {
    const { db } = reportVille()
    expect(db.workTimeEntries.find((entry) => entry.id === 'W-02')?.status).toBe('cancelled')
  })

  it('refuses a second draft and invalid periods', () => {
    const { db } = reportAnna()
    expect(reportVille.bind(null, db)).toThrow('Finish or discard the current recovery draft first.')
    expect(reportAbsence(createSeedDatabase(), { employeeId: 'E-01', startDate: '2026-12-10', endDate: '2026-12-09', reason: 'sick_leave' }, ctx)).toEqual({
      ok: false,
      error: 'The end date is before the start date.',
    })
  })

  it('records verification as an approved absence', () => {
    const { db } = expectOk(
      reportAbsence(createSeedDatabase(), { employeeId: 'E-01', startDate: '2026-12-10', endDate: '2026-12-10', reason: 'sick_leave', verification: { method: 'certificate_seen', by: SUPERVISOR_NAME } }, ctx),
    )
    expect(db.absences.at(-1)).toMatchObject({ status: 'approved', verification: { method: 'certificate_seen', by: SUPERVISOR_NAME, at: DEMO_NOW } })
  })

  it('saves an absence without a draft when nothing is affected', () => {
    const result = expectOk(reportAbsence(createSeedDatabase(), { employeeId: 'E-04', startDate: '2026-12-10', endDate: '2026-12-10', reason: 'vacation' }, ctx))
    expect(result.recoveryId).toBeUndefined()
    expect(result.db.recoveries).toEqual([])
  })
})

describe('drafts', () => {
  it('records and clears supervisor decisions, requiring a reason for overrides', () => {
    const { db, recoveryId = '' } = reportAnna()
    const [, customerB] = activeDraft(db)?.appointmentIds ?? []
    const picked = expectOk(updateDraft(db, { recoveryId, appointmentId: customerB, decision: { kind: 'employee', employeeId: 'E-05' } }, ctx)).db
    expect(activeDraft(picked)?.decisions).toEqual({ [customerB]: { kind: 'employee', employeeId: 'E-05' } })
    expect(activeDraft(picked)?.events.at(-1)?.text).toBe('Olli Saarinen Thu 10 Dec: Juha Laine chosen')
    const cleared = expectOk(updateDraft(picked, { recoveryId, appointmentId: customerB, decision: null }, ctx)).db
    expect(activeDraft(cleared)?.decisions).toEqual({})
    expect(updateDraft(db, { recoveryId, appointmentId: customerB, decision: { kind: 'override', employeeId: 'E-02', reason: ' ' } }, ctx)).toEqual({
      ok: false,
      error: 'A manual override needs a reason.',
    })
  })

  it('discards the draft but keeps the absence and the conflicts', () => {
    const { db, recoveryId = '' } = reportAnna()
    const discarded = expectOk(discardRecovery(db, { recoveryId }, ctx)).db
    expect(activeDraft(discarded)).toBeUndefined()
    expect(discarded.absences).toHaveLength(2)
    const [first] = discarded.recoveries[0].appointmentIds
    expect(stateOf(discarded, first)).toBe('conflict')
    expect(reportVille(discarded).recoveryId).toBe('R-002')
  })
})

describe('approveRecovery', () => {
  it('reassigns Anna’s Thursday to Mika and Sofia with linked changes and notifications', () => {
    const { db, recoveryId = '' } = reportAnna()
    const approved = expectOk(approveRecovery(db, { recoveryId }, ctx)).db
    const [customerA, customerB] = approved.recoveries[0].appointmentIds

    expect(approved.appointments.find((appointment) => appointment.id === customerA)?.assignedEmployeeIds).toEqual(['E-02'])
    expect(approved.appointments.find((appointment) => appointment.id === customerB)?.assignedEmployeeIds).toEqual(['E-03'])
    expect(approved.scheduleChanges.map((change) => [change.id, change.recoveryId, change.decision, change.snapshot.originalNames, change.snapshot.newNames])).toEqual([
      ['SC-001', recoveryId, 'recommended', ['Anna Virtanen'], ['Mika Korhonen']],
      ['SC-002', recoveryId, 'recommended', ['Anna Virtanen'], ['Sofia Nieminen']],
    ])
    expect(approved.notifications.map((notification) => [notification.scheduleChangeId, notification.recipientType, notification.status])).toEqual([
      ['SC-001', 'customer', 'simulated_sent'],
      ['SC-001', 'new_cleaner', 'simulated_sent'],
      ['SC-001', 'absent_cleaner', 'simulated_sent'],
      ['SC-002', 'customer', 'simulated_sent'],
      ['SC-002', 'new_cleaner', 'simulated_sent'],
      ['SC-002', 'absent_cleaner', 'simulated_sent'],
    ])
    expect(approved.notifications[0].message).toBe(
      'Hello Hannele Rantanen, your cleaning on Thu 10 Dec at 08:30 will be done by Mika Korhonen instead of Anna Virtanen. Questions: +358 9 000 0000 (fictional demo number).',
    )
    expect(approved.recoveries[0]).toMatchObject({ status: 'approved', approvedBy: SUPERVISOR_NAME, approvedAt: DEMO_NOW })
    expect(approved.recoveries[0].events.slice(-2).map((event) => event.text)).toEqual([
      `Approved by ${SUPERVISOR_NAME}: 2 reassigned, 0 unresolved`,
      '6 simulated notifications generated',
    ])
    expect(stateOf(approved, customerA)).toBe('reassigned')
    expect(originalAssignment(approved, customerA).originalNames).toEqual(['Anna Virtanen'])
  })

  it('keeps the Wednesday window job unresolved with no new-cleaner notification', () => {
    const { db, recoveryId = '' } = reportVille()
    const approved = expectOk(approveRecovery(db, { recoveryId }, ctx)).db
    const [change] = approved.scheduleChanges
    expect(change).toMatchObject({ decision: 'unresolved', originalEmployeeIds: ['E-07'], newEmployeeIds: [] })
    expect(change.snapshot.unresolvedReason).toBe('No feasible replacement: 8 missing window cleaning skill, 1 already booked at that time')
    expect(approved.notifications.map((notification) => notification.recipientType)).toEqual(['customer', 'absent_cleaner'])
    expect(approved.notifications[0].message).toContain('customer service will be in touch if needed. Questions: +358 9 000 0000 (fictional demo number).')
    expect(approved.notifications[1].message).toMatch(/has been removed from your schedule\.$/)
    expect(stateOf(approved, change.appointmentId)).toBe('unresolved')
    expect(originalAssignment(approved, change.appointmentId).rowEmployeeIds).toEqual(['E-07'])
  })

  it('records manual overrides with their violations', () => {
    const { db, recoveryId = '' } = reportAnna()
    const [, customerB] = activeDraft(db)?.appointmentIds ?? []
    const overridden = expectOk(updateDraft(db, { recoveryId, appointmentId: customerB, decision: { kind: 'override', employeeId: 'E-04', reason: 'Laura agreed to stay late' } }, ctx)).db
    const approved = expectOk(approveRecovery(overridden, { recoveryId }, ctx)).db
    expect(approved.scheduleChanges[1].override).toEqual({ reason: 'Laura agreed to stay late', violations: ['Available only until 13:00 on Thursdays'] })
    expect(stateOf(approved, customerB)).toBe('override')
  })

  it('refuses a plan where a chosen cleaner no longer fits', () => {
    const { db, recoveryId = '' } = reportAnna()
    const [customerA, customerB] = activeDraft(db)?.appointmentIds ?? []
    let draft = expectOk(updateDraft(db, { recoveryId, appointmentId: customerA, decision: { kind: 'employee', employeeId: 'E-04' } }, ctx)).db
    draft = expectOk(updateDraft(draft, { recoveryId, appointmentId: customerB, decision: { kind: 'employee', employeeId: 'E-04' } }, ctx)).db
    expect(approveRecovery(draft, { recoveryId }, ctx).ok).toBe(false)
    expect(planForRecovery(draft, draft.recoveries[0])?.items.map((item) => item.kind === 'assigned' && item.violations.length > 0)).toEqual([true, true])
  })

  it('cannot approve twice, so changes are never duplicated', () => {
    const { db, recoveryId = '' } = reportAnna()
    const approved = expectOk(approveRecovery(db, { recoveryId }, ctx)).db
    expect(approveRecovery(approved, { recoveryId }, ctx)).toEqual({ ok: false, error: 'This recovery is no longer a draft.' })
  })

  it('fails the customer message when there are no contact details', () => {
    const seed = createSeedDatabase()
    seed.customers = seed.customers.map((customer) => (customer.id === 'C-05' ? { ...customer, phone: undefined, email: undefined } : customer))
    const { db, recoveryId = '' } = reportAnna(seed)
    const approved = expectOk(approveRecovery(db, { recoveryId }, ctx)).db
    expect(approved.notifications[0]).toMatchObject({ recipientType: 'customer', status: 'failed' })
    expect(approved.notifications[0].message).toMatch(/\(Not sent: no contact details on file\.\)$/)
  })
})

function appointmentById(db: Database, appointmentId: string) {
  const appointment = db.appointments.find((candidate) => candidate.id === appointmentId)
  if (!appointment) throw new Error(appointmentId)
  return appointment
}

function approvedVille() {
  const { db, recoveryId = '' } = reportVille()
  const approved = expectOk(approveRecovery(db, { recoveryId }, ctx)).db
  return { db: approved, windowJobId: approved.scheduleChanges[0].appointmentId }
}

describe('Find replacement', () => {
  it('starts a follow-up recovery for the unresolved Wednesday window job only', () => {
    const { db, windowJobId } = approvedVille()
    expect(replacementLink(db, appointmentById(db, windowJobId))).toEqual({ absenceId: 'AB-002', parentRecoveryId: 'R-001' })

    const { db: started, recoveryId } = expectOk(startReplacement(db, { appointmentId: windowJobId }, ctx))
    const followUp = activeDraft(started)
    expect(recoveryId).toBe('R-002')
    expect(followUp).toMatchObject({
      id: 'R-002',
      absenceId: 'AB-002',
      parentRecoveryId: 'R-001',
      appointmentIds: [windowJobId],
      status: 'draft',
      decisions: {},
      snapshot: { absentEmployeeName: 'Ville Lindholm', absenceLabel: 'Sick leave, Wed 9 Dec' },
      createdAt: DEMO_NOW,
    })
    expect(followUp?.events.map((event) => [event.kind, event.text])).toEqual([
      ['replacement_started', 'Find replacement started for Anu Hyvönen Wed 9 Dec, follow-up to R-001'],
      ['recommendations_generated', 'Recommendations generated: 0 proposed, 1 unresolved'],
    ])
  })

  it('refuses while another draft is active', () => {
    const { db, windowJobId } = approvedVille()
    const withDraft = reportAnna(db).db
    expect(startReplacement(withDraft, { appointmentId: windowJobId }, ctx)).toEqual({
      ok: false,
      error: 'Finish or discard the current recovery draft first.',
    })
  })

  it('has nothing to recover for an approved override or an untouched appointment', () => {
    const { db, recoveryId = '' } = reportAnna()
    const [, customerB] = activeDraft(db)?.appointmentIds ?? []
    const overridden = expectOk(updateDraft(db, { recoveryId, appointmentId: customerB, decision: { kind: 'override', employeeId: 'E-04', reason: 'Laura agreed to stay late' } }, ctx)).db
    const approved = expectOk(approveRecovery(overridden, { recoveryId }, ctx)).db
    expect(replacementLink(approved, appointmentById(approved, customerB))).toBeUndefined()
    expect(startReplacement(approved, { appointmentId: customerB }, ctx)).toEqual({ ok: false, error: 'This appointment has no absence to recover from.' })
    const seed = createSeedDatabase()
    expect(replacementLink(seed, seed.appointments[0])).toBeUndefined()
  })

  it('recovers an absent assignee after the original draft was discarded', () => {
    const { db, recoveryId = '' } = reportAnna()
    const [customerA] = activeDraft(db)?.appointmentIds ?? []
    const discarded = expectOk(discardRecovery(db, { recoveryId }, ctx)).db
    expect(replacementLink(discarded, appointmentById(discarded, customerA))).toEqual({ absenceId: 'AB-002', parentRecoveryId: 'R-001' })

    const started = expectOk(startReplacement(discarded, { appointmentId: customerA }, ctx)).db
    const followUp = activeDraft(started)
    expect(followUp?.appointmentIds).toEqual([customerA])
    expect(followUp?.events[0].text).toBe('Find replacement started for Hannele Rantanen Thu 10 Dec, follow-up to R-001')
    expect(followUp && planForRecovery(started, followUp)?.items).toEqual([expect.objectContaining({ kind: 'assigned', employeeId: 'E-02' })])
  })

  it('links an absent assignee with no recovery behind it to the absence alone', () => {
    const seed = createSeedDatabase()
    const absence: Absence = { id: 'AB-900', employeeId: 'E-01', startDate: '2026-12-10', endDate: '2026-12-10', reason: 'sick_leave', status: 'reported', createdBy: SUPERVISOR_NAME, createdAt: DEMO_NOW }
    const db: Database = { ...seed, absences: [...seed.absences, absence] }
    const customerA = db.appointments.find((appointment) => appointment.date === '2026-12-10' && appointment.start === '08:30')
    if (!customerA) throw new Error('No Thursday 08:30 job')

    expect(replacementLink(db, customerA)).toEqual({ absenceId: 'AB-900' })
    const followUp = activeDraft(expectOk(startReplacement(db, { appointmentId: customerA.id }, ctx)).db)
    expect(followUp?.parentRecoveryId).toBeUndefined()
    expect(followUp?.events[0].text).toBe('Find replacement started for Hannele Rantanen Thu 10 Dec, for Anna Virtanen’s absence')
  })

  it('does not tell the absent cleaner twice when a follow-up assigns a cleaner', () => {
    const { db, windowJobId } = approvedVille()
    const { db: started, recoveryId = '' } = expectOk(startReplacement(db, { appointmentId: windowJobId }, ctx))
    const overridden = expectOk(
      updateDraft(started, { recoveryId, appointmentId: windowJobId, decision: { kind: 'override', employeeId: 'E-02', reason: 'Mika trained on windows last week' } }, ctx),
    ).db
    const approved = expectOk(approveRecovery(overridden, { recoveryId }, ctx)).db
    const followUpNotifications = approved.notifications.filter((notification) => notification.recoveryId === recoveryId)

    expect(appointmentById(approved, windowJobId).assignedEmployeeIds).toEqual(['E-02'])
    expect(followUpNotifications.map((notification) => [notification.recipientType, notification.recipientName, notification.status])).toEqual([
      ['customer', 'Anu Hyvönen', 'simulated_sent'],
      ['new_cleaner', 'Mika Korhonen', 'simulated_sent'],
      ['absent_cleaner', 'Ville Lindholm', 'not_applicable'],
    ])
    expect(followUpNotifications[0].message).toContain('will now be done by Mika Korhonen.')
    expect(followUpNotifications[0].message).not.toContain('instead of')
    expect(followUpNotifications[2].message).toContain('already told')
  })

  it('keeps offering a follow-up while a pair job is still a cleaner short', () => {
    const { db: approved, windowJobId } = approvedVille()
    const db: Database = {
      ...approved,
      appointments: approved.appointments.map((appointment) => (appointment.id === windowJobId ? { ...appointment, requiredStaff: 2 } : appointment)),
    }
    const { db: started, recoveryId = '' } = expectOk(startReplacement(db, { appointmentId: windowJobId }, ctx))
    const overridden = expectOk(
      updateDraft(started, { recoveryId, appointmentId: windowJobId, decision: { kind: 'override', employeeId: 'E-02', reason: 'Mika trained on windows last week' } }, ctx),
    ).db
    const halfStaffed = expectOk(approveRecovery(overridden, { recoveryId }, ctx)).db

    expect(appointmentById(halfStaffed, windowJobId).assignedEmployeeIds).toEqual(['E-02'])
    expect(stateOf(halfStaffed, windowJobId)).toBe('unresolved')
    expect(replacementLink(halfStaffed, appointmentById(halfStaffed, windowJobId))).toEqual({ absenceId: 'AB-002', parentRecoveryId: recoveryId })
  })

  it('does not link a job that a recovery fully staffed and a later deletion emptied', () => {
    const { db, recoveryId = '' } = reportAnna()
    const [customerA] = activeDraft(db)?.appointmentIds ?? []
    const approved = expectOk(approveRecovery(db, { recoveryId }, ctx)).db
    expect(appointmentById(approved, customerA).assignedEmployeeIds).toEqual(['E-02'])
    const withoutMika = expectOk(deleteEmployee(approved, { employeeId: 'E-02' })).db

    expect(stateOf(withoutMika, customerA)).toBe('unresolved')
    expect(replacementLink(withoutMika, appointmentById(withoutMika, customerA))).toBeUndefined()
  })

  it('does not message anyone again when a follow-up stays unresolved', () => {
    const { db, windowJobId } = approvedVille()
    const { db: started, recoveryId = '' } = expectOk(startReplacement(db, { appointmentId: windowJobId }, ctx))
    const approved = expectOk(approveRecovery(started, { recoveryId }, ctx)).db
    const followUpNotifications = approved.notifications.filter((notification) => notification.recoveryId === recoveryId)

    expect(followUpNotifications.map((notification) => [notification.recipientType, notification.status])).toEqual([
      ['customer', 'not_applicable'],
      ['absent_cleaner', 'not_applicable'],
    ])
  })
})

describe('deletes', () => {
  it('leaves deleted employees’ appointments understaffed and history intact', () => {
    const { db, recoveryId = '' } = reportAnna()
    const approved = expectOk(approveRecovery(db, { recoveryId }, ctx)).db
    const afterDelete = expectOk(deleteEmployee(approved, { employeeId: 'E-02' })).db
    const [customerA] = approved.recoveries[0].appointmentIds
    expect(stateOf(afterDelete, customerA)).toBe('unresolved')
    expect(afterDelete.scheduleChanges[0].snapshot.newNames).toEqual(['Mika Korhonen'])
    expect(afterDelete.agreements.find((agreement) => agreement.id === 'AG-05')?.substituteEmployeeIds).toEqual([])
  })

  it('keeps a deleted employee on completed appointments, so only upcoming work needs attention', () => {
    const db = createSeedDatabase()
    const afterDelete = expectOk(deleteEmployee(db, { employeeId: 'E-02' })).db
    const completed = afterDelete.appointments.filter((appointment) => appointment.status === 'completed')

    expect(completed.filter((appointment) => appointment.assignedEmployeeIds.includes('E-02')).length).toBeGreaterThan(0)
    expect(attentionItems(afterDelete)).toHaveLength(deleteEmployeeImpact(db, 'E-02').appointmentCount)
  })

  it('cascades a customer to properties, agreements and appointments, and prunes the draft', () => {
    const { db } = reportAnna()
    const afterDelete = expectOk(deleteCustomer(db, { customerId: 'C-05' })).db
    expect(afterDelete.properties.some((property) => property.customerId === 'C-05')).toBe(false)
    expect(afterDelete.agreements.some((agreement) => agreement.customerId === 'C-05')).toBe(false)
    expect(afterDelete.appointments.some((appointment) => appointment.propertyId === 'P-05')).toBe(false)
    expect(activeDraft(afterDelete)?.appointmentIds).toHaveLength(1)
  })
})

describe('appointmentState', () => {
  it('is assigned for an untouched appointment and unresolved for an understaffed one', () => {
    const seed = createSeedDatabase()
    const first = seed.appointments[0]
    expect(appointmentState(first, seed)).toBe('assigned')
    expect(appointmentState({ ...first, assignedEmployeeIds: [] }, seed)).toBe('unresolved')
  })
})
