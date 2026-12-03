import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from '@/app/App'
import { AppStateProvider } from '@/app/app-state'
import { memoryStorage } from '@/data/memory-storage'
import { DATABASE_KEY, PREFERENCES_KEY } from '@/data/repository'
import { createSeedDatabase, DEMO_NOW, SUPERVISOR_NAME } from '@/data/seed'
import { approveRecovery, reportAbsence, type CommandResult } from '@/domain/commands/recovery'
import type { CommandContext, Database } from '@/domain/model'

const ctx: CommandContext = { now: DEMO_NOW, user: { name: SUPERVISOR_NAME } }

function expectOk(result: CommandResult): { db: Database; recoveryId?: string } {
  if (!result.ok) throw new Error(result.error)
  return result
}

function withAnnaAbsent(): Database {
  return expectOk(reportAbsence(createSeedDatabase(), { employeeId: 'E-01', startDate: '2026-12-10', endDate: '2026-12-10', reason: 'sick_leave' }, ctx)).db
}

function approvedVille(): Database {
  const { db, recoveryId = '' } = expectOk(
    reportAbsence(createSeedDatabase(), { employeeId: 'E-07', startDate: '2026-12-09', endDate: '2026-12-09', reason: 'sick_leave' }, ctx),
  )
  return expectOk(approveRecovery(db, { recoveryId }, ctx)).db
}

function savedStorage(db: Database) {
  return memoryStorage({ [DATABASE_KEY]: JSON.stringify(db) })
}

function renderApp(storage: Storage = memoryStorage()) {
  render(
    <AppStateProvider storage={storage}>
      <App />
    </AppStateProvider>,
  )
}

function savedPreferences(storage: Storage): unknown {
  return JSON.parse(storage.getItem(PREFERENCES_KEY) ?? '{}')
}

function dayHeaders() {
  return screen.getAllByRole('columnheader').slice(1).map((header) => header.textContent)
}

describe('Schedule week grid', () => {
  it('opens on 7–13 Dec with Monday-to-Sunday headers and stays within the seeded weeks', async () => {
    const user = userEvent.setup()
    const storage = memoryStorage()
    renderApp(storage)

    expect(dayHeaders()).toEqual(['Mon 7.12. Today', 'Tue 8.12.', 'Wed 9.12.', 'Thu 10.12.', 'Fri 11.12.', 'Sat 12.12.', 'Sun 13.12.'])
    expect(screen.getByRole('rowheader', { name: /Anna Virtanen/ })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next week' }))
    expect(dayHeaders()[0]).toBe('Mon 14.12.')
    expect(screen.getByRole('button', { name: 'Next week' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Previous week' }))
    await user.click(screen.getByRole('button', { name: 'Previous week' }))
    expect(dayHeaders()[0]).toBe('Mon 30.11.')
    expect(screen.getByRole('button', { name: 'Previous week' })).toBeDisabled()
    expect(savedPreferences(storage)).toEqual({ weekStart: '2026-11-30' })
  })

  it('keeps the selected week when switching views', async () => {
    const user = userEvent.setup()
    renderApp()

    await user.click(screen.getByRole('button', { name: 'Next week' }))
    const mainNav = screen.getByRole('navigation', { name: 'Main' })
    await user.click(within(mainNav).getByRole('button', { name: 'Recovery' }))
    await user.click(within(mainNav).getByRole('button', { name: 'Schedule' }))

    expect(dayHeaders()[0]).toBe('Mon 14.12.')
  })

  it('opens appointment details from a block by keyboard and returns focus on close', async () => {
    const user = userEvent.setup()
    renderApp()
    const block = screen.getByRole('button', { name: 'Hannele Rantanen, 08:30–11:30, Assigned' })

    block.focus()
    await user.keyboard('{Enter}')
    const dialog = screen.getByRole('dialog', { name: 'Hannele Rantanen' })
    expect(dialog).toHaveTextContent('Status: Assigned')
    expect(dialog).toHaveTextContent('2 cats')
    expect(dialog).toHaveTextContent('Regular home cleaning')
    expect(dialog).toHaveTextContent('Anna Virtanen')

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(block).toHaveFocus()
  })

  it('shows an unresolved job in its original row and counts it in the day header', () => {
    renderApp(savedStorage(approvedVille()))

    expect(screen.getByRole('columnheader', { name: 'Wed 9.12. 1 unresolved' })).toBeInTheDocument()
    const villeRow = screen.getByRole('rowheader', { name: /Ville Lindholm/ }).closest('tr')
    if (!villeRow) throw new Error('No row for Ville')
    const block = within(villeRow).getByRole('button', { name: /, Unresolved$/ })
    expect(block).toHaveTextContent('Originally Ville Lindholm')
  })
})

describe('Schedule legend', () => {
  it('groups what needs attention apart from settled work and explains the block icons, without Recovery-only marks', () => {
    renderApp()
    const legend = screen.getByRole('group', { name: 'Schedule legend' })
    const entries = (name: string) =>
      within(within(legend).getByRole('list', { name })).getAllByRole('listitem').map((entry) => entry.textContent)

    expect(entries('Needs attention')).toEqual(['Unresolved', 'Assignee absent', 'Override'])
    expect(entries('Settled')).toEqual(['Assigned', 'Reassigned'])
    expect(entries('Also shown')).toEqual(['Absence', 'Pets', 'Two cleaners', 'Office visit', 'Customer vs Cleaner'])
    expect(legend).not.toHaveTextContent('Proposed')
  })
})

describe('Needs attention', () => {
  it('stays calm and closed when nothing needs attention, and opens an empty rail on request', async () => {
    const user = userEvent.setup()
    renderApp()

    expect(screen.queryByRole('complementary', { name: /Needs attention/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Nothing needs attention' }))

    const rail = screen.getByRole('complementary', { name: /Needs attention/ })
    expect(rail).toHaveTextContent('Nothing needs attention')
    expect(within(rail).getByRole('heading', { level: 2 })).toHaveFocus()
  })

  it('counts Anna’s absence, opens the rail, and shows an item in the schedule', async () => {
    const user = userEvent.setup()
    renderApp(savedStorage(withAnnaAbsent()))

    expect(screen.getByRole('button', { name: '2 need attention' })).toBeInTheDocument()
    const rail = screen.getByRole('complementary', { name: /Needs attention/ })
    expect(within(rail).getByRole('button', { name: /Thu 10 Dec/ })).toHaveAttribute('aria-expanded', 'true')

    await user.click(screen.getByRole('button', { name: 'Previous week' }))
    const item = within(rail).getByRole('button', { name: /Hannele Rantanen · 08:30–11:30/ })
    await user.click(item)
    expect(rail).toHaveTextContent('Assigned to Anna Virtanen, who is absent (Sick leave, Thu 10 Dec).')
    await user.click(within(rail).getByRole('button', { name: 'Show in schedule' }))

    expect(dayHeaders()[0]).toBe('Mon 7.12. Today')
    expect(screen.getByRole('button', { name: 'Hannele Rantanen, 08:30–11:30, Assignee absent' })).toHaveFocus()
  })

  it('remembers that the supervisor closed the rail', async () => {
    const user = userEvent.setup()
    const storage = savedStorage(withAnnaAbsent())
    renderApp(storage)

    await user.click(screen.getByRole('button', { name: 'Hide Needs attention' }))
    expect(screen.queryByRole('complementary', { name: /Needs attention/ })).not.toBeInTheDocument()
    expect(savedPreferences(storage)).toEqual({ isAttentionRailOpen: false })

    cleanup()
    renderApp(storage)
    expect(screen.queryByRole('complementary', { name: /Needs attention/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Needs attention (2)' }))
    expect(screen.getByRole('complementary', { name: /Needs attention/ })).toBeInTheDocument()
  })

  it('starts a follow-up recovery for the unresolved window job with Find replacement', async () => {
    const user = userEvent.setup()
    renderApp(savedStorage(approvedVille()))

    const rail = screen.getByRole('complementary', { name: /Needs attention/ })
    await user.click(within(rail).getByRole('button', { name: /Anu Hyvönen · 10:00–13:00/ }))
    await user.click(within(rail).getByRole('button', { name: 'Find replacement' }))

    const heading = screen.getByRole('heading', { level: 1 })
    expect(heading).toHaveTextContent('Recovery')
    expect(heading).toHaveFocus()
    expect(screen.getByText(/Follow-up to/)).toHaveTextContent('Recovery R-002 · Draft · Follow-up to R-001')
    const appointments = within(screen.getByRole('region', { name: 'Wed 9.12.' })).getAllByRole('listitem')
    expect(appointments).toHaveLength(1)
    expect(appointments[0]).toHaveTextContent('Anu Hyvönen')
    expect(appointments[0]).toHaveTextContent('Unassigned')
    const reviewRow = within(screen.getByRole('table', { name: /Original and proposed/ })).getByRole('row', { name: /Anu Hyvönen/ })
    expect(within(reviewRow).getAllByRole('cell')[0]).toHaveTextContent('Unassigned')

    await user.click(screen.getByRole('button', { name: 'Discard draft' }))
    const confirmation = screen.getByRole('alertdialog', { name: /Discard/ })
    expect(confirmation).toHaveTextContent('stays unresolved in the schedule')
    expect(confirmation).not.toHaveTextContent('conflicts')
  })

  it('explains why Find replacement cannot start while another draft is active', async () => {
    const user = userEvent.setup()
    const withAnnaDraft = expectOk(
      reportAbsence(approvedVille(), { employeeId: 'E-01', startDate: '2026-12-10', endDate: '2026-12-10', reason: 'sick_leave' }, ctx),
    ).db
    renderApp(savedStorage(withAnnaDraft))

    const rail = screen.getByRole('complementary', { name: /Needs attention/ })
    await user.click(within(rail).getByRole('button', { name: /Anu Hyvönen · 10:00–13:00/ }))
    await user.click(within(rail).getByRole('button', { name: 'Find replacement' }))

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Schedule')
    expect(screen.getByRole('status')).toHaveTextContent('Finish or discard the current recovery draft first.')
  })

  it('starts a day group with more than five items collapsed', async () => {
    const user = userEvent.setup()
    const seed = createSeedDatabase()
    const db: Database = {
      ...seed,
      appointments: seed.appointments.map((appointment) =>
        appointment.date === '2026-12-07' ? { ...appointment, assignedEmployeeIds: [] } : appointment,
      ),
    }
    renderApp(savedStorage(db))

    const groupToggle = screen.getByRole('button', { name: /Mon 7 Dec/ })
    expect(groupToggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('button', { name: /Eeva Lehtonen ·/ })).not.toBeInTheDocument()

    await user.click(groupToggle)
    expect(screen.getByRole('button', { name: /Eeva Lehtonen ·/ })).toBeInTheDocument()
  })
})
