import { render, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from '@/app/App'
import { AppStateProvider } from '@/app/app-state'
import { memoryStorage } from '@/data/memory-storage'
import { DATABASE_KEY } from '@/data/repository'
import { createSeedDatabase, DEMO_NOW, SUPERVISOR_NAME } from '@/data/seed'
import { deleteCustomer, deleteEmployee } from '@/domain/commands/delete'
import { approveRecovery, discardRecovery, reportAbsence, startReplacement, type CommandResult } from '@/domain/commands/recovery'
import type { CommandContext, Database } from '@/domain/model'

const ctx: CommandContext = { now: DEMO_NOW, user: { name: SUPERVISOR_NAME } }

function expectOk(result: CommandResult): { db: Database; recoveryId?: string } {
  if (!result.ok) throw new Error(result.error)
  return result
}

function reportAnna(): { db: Database; recoveryId?: string } {
  return expectOk(reportAbsence(createSeedDatabase(), { employeeId: 'E-01', startDate: '2026-12-10', endDate: '2026-12-10', reason: 'sick_leave' }, ctx))
}

function approvedAnna(): Database {
  const { db, recoveryId = '' } = reportAnna()
  return expectOk(approveRecovery(db, { recoveryId }, ctx)).db
}

async function openHistory(user: UserEvent, db?: Database) {
  const storage = db ? memoryStorage({ [DATABASE_KEY]: JSON.stringify(db) }) : memoryStorage()
  render(
    <AppStateProvider storage={storage}>
      <App />
    </AppStateProvider>,
  )
  await user.click(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('button', { name: 'History' }))
}

function entryToggle(recoveryId: string) {
  return screen.getByRole('button', { name: new RegExp(`^${recoveryId}\\b`) })
}

async function expandEntry(user: UserEvent, recoveryId: string) {
  const toggle = entryToggle(recoveryId)
  expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await user.click(toggle)
  expect(toggle).toHaveAttribute('aria-expanded', 'true')
  const details = document.getElementById(toggle.getAttribute('aria-controls') ?? '')
  if (!details) throw new Error(`No details for ${recoveryId}`)
  return details
}

function notificationGroup(details: HTMLElement, customerName: string) {
  return within(details).getByRole('region', { name: new RegExp(`^Notifications for ${customerName}`) })
}

describe('Change History', () => {
  it('explains that nothing has happened yet', async () => {
    const user = userEvent.setup()
    await openHistory(user)

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Change History')
    expect(screen.getByRole('heading', { level: 2, name: 'No recoveries yet' })).toBeInTheDocument()
  })

  it('summarises Anna’s approved recovery and expands to its timeline, changes and readable notifications', async () => {
    const user = userEvent.setup()
    await openHistory(user, approvedAnna())

    const toggle = entryToggle('R-001')
    expect(toggle).toHaveTextContent('Anna Virtanen')
    expect(toggle).toHaveTextContent('Sick leave, Thu 10 Dec')
    expect(toggle).toHaveTextContent('2 affected appointments')
    expect(toggle).toHaveTextContent('2 reassigned · 0 unresolved')
    expect(toggle).toHaveTextContent(`Approved Mon 7 Dec 07:30 by ${SUPERVISOR_NAME}`)

    const details = await expandEntry(user, 'R-001')
    const timeline = within(details).getByRole('list', { name: 'Timeline' })
    const events = within(timeline).getAllByRole('listitem')
    expect(events.map((event) => event.textContent)).toEqual([
      expect.stringContaining('Absence registered for Anna Virtanen: Sick leave, Thu 10 Dec'),
      expect.stringContaining('2 affected appointments identified over 1 day'),
      expect.stringContaining('Recommendations generated: 2 proposed, 0 unresolved'),
      expect.stringContaining(`Approved by ${SUPERVISOR_NAME}: 2 reassigned, 0 unresolved`),
      expect.stringContaining('6 simulated notifications generated'),
    ])
    expect(events[0]).toHaveTextContent('Mon 7 Dec 07:30')
    const changes = within(details).getByRole('list', { name: 'Changes' })
    expect(within(changes).getAllByRole('listitem').map((change) => change.textContent)).toEqual([
      expect.stringMatching(/Hannele Rantanen.*Anna Virtanen → Mika Korhonen/),
      expect.stringMatching(/Olli Saarinen.*Anna Virtanen → Sofia Nieminen/),
    ])

    expect(details).toHaveTextContent('No real email or SMS was sent.')
    const hannele = notificationGroup(details, 'Hannele Rantanen')
    expect(within(hannele).getAllByRole('listitem').map((row) => row.getAttribute('aria-label'))).toEqual([
      'Hannele Rantanen, Customer',
      'Mika Korhonen, New cleaner',
      'Anna Virtanen, Absent cleaner',
    ])
    const customerRow = within(hannele).getByRole('listitem', { name: 'Hannele Rantanen, Customer' })
    expect(customerRow).toHaveTextContent('Simulated — sent')
    expect(customerRow).not.toHaveTextContent('instead of')
    const readMessage = within(customerRow).getByRole('button', { name: /Read message/ })
    await user.click(readMessage)
    expect(readMessage).toHaveAttribute('aria-expanded', 'true')
    expect(customerRow).toHaveTextContent('will be done by Mika Korhonen instead of Anna Virtanen')
  })

  it('keeps showing the names it recorded after the employee and customer are deleted', async () => {
    const user = userEvent.setup()
    const withoutMika = expectOk(deleteEmployee(approvedAnna(), { employeeId: 'E-02' })).db
    const withoutHannele = expectOk(deleteCustomer(withoutMika, { customerId: 'C-05' })).db
    await openHistory(user, withoutHannele)

    expect(entryToggle('R-001')).toHaveTextContent('2 affected appointments')
    const details = await expandEntry(user, 'R-001')
    const changes = within(details).getByRole('list', { name: 'Changes' })
    expect(changes).toHaveTextContent('Hannele Rantanen')
    expect(changes).toHaveTextContent('Anna Virtanen → Mika Korhonen')
    expect(within(notificationGroup(details, 'Hannele Rantanen')).getByRole('listitem', { name: 'Mika Korhonen, New cleaner' })).toBeInTheDocument()
  })

  it('shows a discarded draft as discarded with no changes', async () => {
    const user = userEvent.setup()
    const { db, recoveryId = '' } = reportAnna()
    await openHistory(user, expectOk(discardRecovery(db, { recoveryId }, ctx)).db)

    expect(entryToggle('R-001')).toHaveTextContent('Discarded Mon 7 Dec 07:30')
    const details = await expandEntry(user, 'R-001')
    expect(within(details).getByRole('list', { name: 'Timeline' })).toHaveTextContent(`Draft discarded by ${SUPERVISOR_NAME}`)
    expect(details).toHaveTextContent('No changes were made.')
    expect(within(details).queryByRole('list', { name: 'Changes' })).not.toBeInTheDocument()
  })

  it('lists a follow-up first, links it to its parent and records that nobody needed another message', async () => {
    const user = userEvent.setup()
    const { db, recoveryId = '' } = expectOk(
      reportAbsence(createSeedDatabase(), { employeeId: 'E-07', startDate: '2026-12-09', endDate: '2026-12-09', reason: 'sick_leave' }, ctx),
    )
    const approved = expectOk(approveRecovery(db, { recoveryId }, ctx)).db
    const { db: started, recoveryId: followUpId = '' } = expectOk(startReplacement(approved, { appointmentId: approved.scheduleChanges[0].appointmentId }, ctx))
    await openHistory(user, expectOk(approveRecovery(started, { recoveryId: followUpId }, ctx)).db)

    const toggles = screen.getAllByRole('button', { name: /^R-00\d/ })
    expect(toggles.map((toggle) => toggle.textContent?.slice(0, 5))).toEqual(['R-002', 'R-001'])
    expect(entryToggle('R-002')).toHaveTextContent('Follow-up to R-001')
    expect(entryToggle('R-002')).toHaveTextContent('0 reassigned · 1 unresolved')

    const details = await expandEntry(user, 'R-002')
    expect(within(details).getByRole('list', { name: 'Changes' })).toHaveTextContent('Unassigned → Unresolved')
    const anu = notificationGroup(details, 'Anu Hyvönen')
    expect(within(anu).getAllByRole('listitem').map((row) => [row.getAttribute('aria-label'), row.textContent?.includes('Not applicable')])).toEqual([
      ['Anu Hyvönen, Customer', true],
      ['Ville Lindholm, Absent cleaner', true],
    ])
  })
})
