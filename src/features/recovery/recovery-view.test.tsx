import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from '@/app/App'
import { AppStateProvider } from '@/app/app-state'
import { memoryStorage } from '@/data/memory-storage'

function renderApp(storage: Storage = memoryStorage()) {
  render(
    <AppStateProvider storage={storage}>
      <App />
    </AppStateProvider>,
  )
}

function mainNavButton(name: string) {
  return within(screen.getByRole('navigation', { name: 'Main' })).getByRole('button', { name })
}

async function chooseScenario(user: UserEvent, label: string) {
  await user.click(within(screen.getByRole('region', { name: 'Demo scenarios' })).getByRole('button', { name: label }))
  return screen.getByRole('dialog', { name: 'Report absence' })
}

async function setValue(user: UserEvent, field: HTMLElement, text: string) {
  await user.clear(field)
  await user.type(field, text)
}

function dayGroup(name: string) {
  return screen.getByRole('region', { name })
}

describe('Absence form', () => {
  it('prefills Anna’s Thursday scenario', async () => {
    const user = userEvent.setup()
    renderApp()

    const dialog = await chooseScenario(user, 'Anna is sick on Thursday')

    expect(within(dialog).getByLabelText('Employee')).toHaveDisplayValue('Anna Virtanen')
    expect(within(dialog).getByLabelText('Start date')).toHaveValue('2026-12-10')
    expect(within(dialog).getByLabelText('End date')).toHaveValue('2026-12-10')
    expect(within(dialog).getByLabelText('Category')).toHaveDisplayValue('Sick leave')
    expect(within(dialog).getByLabelText('Specific hours')).not.toBeChecked()
  })

  it('prefills Ville’s Wednesday scenario', async () => {
    const user = userEvent.setup()
    renderApp()

    const dialog = await chooseScenario(user, 'Ville is sick on Wednesday')

    expect(within(dialog).getByLabelText('Employee')).toHaveDisplayValue('Ville Lindholm')
    expect(within(dialog).getByLabelText('Start date')).toHaveValue('2026-12-09')
    expect(within(dialog).getByLabelText('End date')).toHaveValue('2026-12-09')
    expect(within(dialog).getByLabelText('Category')).toHaveDisplayValue('Sick leave')
  })

  it('opens empty on the demo date and defaults the checker to the supervisor', async () => {
    const user = userEvent.setup()
    renderApp()

    await user.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Report absence' }))
    const dialog = screen.getByRole('dialog', { name: 'Report absence' })

    expect(within(dialog).getByLabelText('Employee')).toHaveValue('')
    expect(within(dialog).getByLabelText('Start date')).toHaveValue('2026-12-07')
    expect(within(dialog).queryByLabelText('Checked by')).not.toBeInTheDocument()
    await user.click(within(dialog).getByLabelText('Absence checked'))
    expect(within(dialog).getByLabelText('Checked by')).toHaveValue('Sari Mäkinen')
    expect(within(dialog).getByLabelText('Certificate seen')).toBeChecked()
  })

  it('shows the command’s error and keeps the form open', async () => {
    const user = userEvent.setup()
    renderApp()

    const dialog = await chooseScenario(user, 'Anna is sick on Thursday')
    await setValue(user, within(dialog).getByLabelText('End date'), '2026-12-08')
    await user.click(within(dialog).getByRole('button', { name: 'Save absence' }))

    expect(within(dialog).getByRole('alert')).toHaveTextContent('The end date is before the start date.')
    await user.keyboard('{Escape}')
    expect(screen.getByRole('button', { name: 'Nothing needs attention' })).toBeInTheDocument()
  })

  it('saves an absence that touches no appointments and says so', async () => {
    const user = userEvent.setup()
    renderApp()

    const dialog = await chooseScenario(user, 'Anna is sick on Thursday')
    await setValue(user, within(dialog).getByLabelText('Start date'), '2026-12-13')
    await setValue(user, within(dialog).getByLabelText('End date'), '2026-12-13')
    await user.click(within(dialog).getByRole('button', { name: 'Save absence' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Schedule')
    expect(screen.getByRole('status')).toHaveTextContent('Absence saved. No appointments were affected.')
  })
})

describe('Recovery draft', () => {
  it('opens Recovery with Anna’s two Thursday appointments and flags them in the schedule', async () => {
    const user = userEvent.setup()
    renderApp()

    const dialog = await chooseScenario(user, 'Anna is sick on Thursday')
    await user.click(within(dialog).getByRole('button', { name: 'Save absence' }))

    const heading = screen.getByRole('heading', { level: 1 })
    expect(heading).toHaveTextContent('Recovery')
    expect(heading).toHaveFocus()
    expect(screen.getByRole('heading', { level: 2, name: /Anna Virtanen/ })).toHaveTextContent('Sick leave, Thu 10 Dec')
    expect(screen.getByText('R-001')).toBeInTheDocument()
    const thursday = dayGroup('Thu 10.12.')
    const appointments = within(thursday).getAllByRole('listitem')
    expect(appointments).toHaveLength(2)
    expect(appointments[0]).toHaveTextContent('Hannele Rantanen')
    expect(appointments[0]).toHaveTextContent('08:30–11:30')
    expect(appointments[0]).toHaveTextContent('Anna Virtanen')
    expect(appointments[1]).toHaveTextContent('Olli Saarinen')
    expect(appointments[1]).toHaveTextContent('12:15–15:15')

    await user.click(mainNavButton('Schedule'))
    expect(screen.getByRole('button', { name: '2 need attention' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hannele Rantanen, 08:30–11:30, Assignee absent' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Olli Saarinen, 12:15–15:15, Assignee absent' })).toBeInTheDocument()
  })

  it('affects only the appointment inside a partial-day absence', async () => {
    const user = userEvent.setup()
    renderApp()

    const dialog = await chooseScenario(user, 'Anna is sick on Thursday')
    await user.click(within(dialog).getByLabelText('Specific hours'))
    await setValue(user, within(dialog).getByLabelText('Start time'), '12:00')
    await setValue(user, within(dialog).getByLabelText('End time'), '18:00')
    await user.click(within(dialog).getByRole('button', { name: 'Save absence' }))

    const appointments = within(dayGroup('Thu 10.12.')).getAllByRole('listitem')
    expect(appointments).toHaveLength(1)
    expect(appointments[0]).toHaveTextContent('Olli Saarinen')
    expect(screen.queryByText('Hannele Rantanen')).not.toBeInTheDocument()
  })

  it('groups a multi-day absence into one recovery by day', async () => {
    const user = userEvent.setup()
    renderApp()

    const dialog = await chooseScenario(user, 'Ville is sick on Wednesday')
    await setValue(user, within(dialog).getByLabelText('End date'), '2026-12-10')
    await user.click(within(dialog).getByRole('button', { name: 'Save absence' }))

    expect(screen.getByText('R-001')).toBeInTheDocument()
    expect(within(dayGroup('Wed 9.12.')).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      expect.stringContaining('Anu Hyvönen'),
    ])
    expect(within(dayGroup('Thu 10.12.')).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      expect.stringContaining('Petri Kokkonen'),
      expect.stringContaining('Minna Soininen'),
    ])
  })

  it('blocks a second absence while a draft is active', async () => {
    const user = userEvent.setup()
    renderApp()

    await user.click(within(await chooseScenario(user, 'Anna is sick on Thursday')).getByRole('button', { name: 'Save absence' }))
    const dialog = await chooseScenario(user, 'Ville is sick on Wednesday')

    expect(dialog).toHaveTextContent('Finish or discard the current recovery first.')
    expect(within(dialog).queryByLabelText('Employee')).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Go to Recovery' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Recovery')
  })

  it('discards the draft but keeps the absence and its conflicts', async () => {
    const user = userEvent.setup()
    renderApp()

    await user.click(within(await chooseScenario(user, 'Anna is sick on Thursday')).getByRole('button', { name: 'Save absence' }))
    await user.click(screen.getByRole('button', { name: 'Discard draft' }))
    const confirmation = screen.getByRole('alertdialog', { name: /Discard/ })
    expect(confirmation).toHaveTextContent('stay in the schedule')
    await user.click(within(confirmation).getByRole('button', { name: 'Discard draft' }))

    expect(screen.getByRole('heading', { level: 2, name: 'No active recovery' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
    await user.click(mainNavButton('Schedule'))
    expect(screen.getByRole('button', { name: '2 need attention' })).toBeInTheDocument()
  })

  it('keeps the draft after a remount on the same storage', async () => {
    const user = userEvent.setup()
    const storage = memoryStorage()
    renderApp(storage)

    await user.click(within(await chooseScenario(user, 'Anna is sick on Thursday')).getByRole('button', { name: 'Save absence' }))
    cleanup()
    renderApp(storage)
    await user.click(mainNavButton('Recovery'))

    expect(screen.getByText('R-001')).toBeInTheDocument()
    expect(within(dayGroup('Thu 10.12.')).getAllByRole('listitem')).toHaveLength(2)
  })

  it('shows an empty state with a way to report an absence', async () => {
    const user = userEvent.setup()
    renderApp()

    await user.click(mainNavButton('Recovery'))
    expect(screen.getByRole('heading', { level: 2, name: 'No active recovery' })).toBeInTheDocument()
    await user.click(within(screen.getByRole('main')).getByRole('button', { name: 'Report absence' }))

    expect(screen.getByRole('dialog', { name: 'Report absence' })).toBeInTheDocument()
  })
})
