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

async function reportScenario(user: UserEvent, label: string) {
  await user.click(within(await chooseScenario(user, label)).getByRole('button', { name: 'Save absence' }))
}

function decisionCard(customerName: string) {
  return screen.getByRole('listitem', { name: customerName })
}

function outcomeOf(customerName: string) {
  return within(decisionCard(customerName)).getByRole('group', { name: 'Plan outcome' })
}

function candidateNames(customerName: string, table: 'Top candidates' | 'Cannot take this job') {
  const candidates = within(decisionCard(customerName)).getByRole('table', { name: new RegExp(table) })
  return within(candidates)
    .getAllByRole('rowheader')
    .map((header) => header.textContent)
}

function timelineRow(employeeName: string) {
  return within(screen.getByRole('region', { name: /Recovery timeline/ })).getByRole('list', { name: employeeName })
}

function timelineLabels(employeeName: string) {
  return within(timelineRow(employeeName))
    .queryAllByRole('listitem')
    .map((block) => block.getAttribute('aria-label'))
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

  it('previews the affected appointments before saving and updates as the dates change', async () => {
    const user = userEvent.setup()
    renderApp()

    const dialog = await chooseScenario(user, 'Anna is sick on Thursday')
    const preview = within(dialog).getByRole('region', { name: /Affects 2 appointments/ })
    expect(within(preview).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Thu 10 Dec 08:30–11:30 · Hannele Rantanen',
      'Thu 10 Dec 12:15–15:15 · Olli Saarinen',
    ])

    await setValue(user, within(dialog).getByLabelText('Start date'), '2026-12-13')
    await setValue(user, within(dialog).getByLabelText('End date'), '2026-12-13')
    expect(within(dialog).getByRole('region', { name: /No appointments affected/ })).toBeInTheDocument()
  })

  it('hides the preview while specific hours are incomplete or out of order', async () => {
    const user = userEvent.setup()
    renderApp()

    const dialog = await chooseScenario(user, 'Anna is sick on Thursday')
    await user.click(within(dialog).getByLabelText('Specific hours'))
    expect(within(dialog).queryByRole('region', { name: /Affects|No appointments/ })).not.toBeInTheDocument()

    await setValue(user, within(dialog).getByLabelText('Start time'), '12:00')
    expect(within(dialog).queryByRole('region', { name: /Affects|No appointments/ })).not.toBeInTheDocument()

    await setValue(user, within(dialog).getByLabelText('End time'), '11:00')
    expect(within(dialog).queryByRole('region', { name: /Affects|No appointments/ })).not.toBeInTheDocument()

    await setValue(user, within(dialog).getByLabelText('End time'), '17:00')
    expect(within(dialog).getByRole('region', { name: /Affects 1 appointment$/ })).toHaveTextContent('Olli Saarinen')
  })

  it('reports an absence from an employee’s schedule row with the employee filled in', async () => {
    const user = userEvent.setup()
    renderApp()

    await user.click(screen.getByRole('button', { name: 'Report absence for Ville Lindholm' }))

    const dialog = screen.getByRole('dialog', { name: 'Report absence' })
    expect(within(dialog).getByLabelText('Employee')).toHaveDisplayValue('Ville Lindholm')
    expect(within(dialog).getByLabelText('Start date')).toHaveValue('2026-12-07')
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

describe('Recovery decisions', () => {
  it('recommends Mika for Customer A and Sofia for Customer B with reasons and rejected cleaners', async () => {
    const user = userEvent.setup()
    renderApp()
    await reportScenario(user, 'Anna is sick on Thursday')

    expect(outcomeOf('Hannele Rantanen')).toHaveTextContent('Proposed: Mika Korhonen')
    expect(outcomeOf('Hannele Rantanen')).toHaveTextContent('Recommended')
    expect(outcomeOf('Olli Saarinen')).toHaveTextContent('Proposed: Sofia Nieminen')
    expect(candidateNames('Hannele Rantanen', 'Top candidates')).toEqual([expect.stringContaining('Mika Korhonen'), expect.stringContaining('Laura Mäkelä')])
    expect(candidateNames('Olli Saarinen', 'Top candidates')).toEqual([expect.stringContaining('Sofia Nieminen'), expect.stringContaining('Juha Laine')])
    expect(within(decisionCard('Hannele Rantanen')).getByRole('table', { name: /Top candidates/ })).toHaveTextContent('The customer’s preferred substitute')
    expect(within(decisionCard('Olli Saarinen')).getByRole('row', { name: /Juha Laine/ })).toHaveTextContent('45 min additional travel')
    expect(within(decisionCard('Olli Saarinen')).getByRole('row', { name: /Laura Mäkelä/ })).toHaveTextContent('Available only until 13:00 on Thursdays')
    expect(within(decisionCard('Hannele Rantanen')).getByRole('row', { name: /Elina Heikkinen/ })).toHaveTextContent('Allergic to cats (property has 2 cats)')

    expect(timelineLabels('Anna Virtanen')).toEqual(['08:30–11:30, Hannele Rantanen, Assignee absent', '12:15–15:15, Olli Saarinen, Assignee absent'])
    expect(timelineLabels('Mika Korhonen')).toContain('08:30–11:30, Hannele Rantanen, Proposed')
    expect(timelineLabels('Sofia Nieminen')).toContain('12:15–15:15, Olli Saarinen, Proposed')
    expect(screen.getByRole('button', { name: 'Approve 2 changes' })).toBeEnabled()
  })

  it('switches Customer B to another candidate and back to the recommendation', async () => {
    const user = userEvent.setup()
    renderApp()
    await reportScenario(user, 'Anna is sick on Thursday')

    await user.click(within(decisionCard('Olli Saarinen')).getByRole('button', { name: 'Choose Juha Laine' }))
    expect(outcomeOf('Olli Saarinen')).toHaveTextContent('Proposed: Juha Laine')
    expect(outcomeOf('Olli Saarinen')).toHaveTextContent('Your choice')
    expect(timelineLabels('Juha Laine')).toContain('12:15–15:15, Olli Saarinen, Proposed')
    expect(timelineLabels('Sofia Nieminen')).not.toContain('12:15–15:15, Olli Saarinen, Proposed')

    await user.click(within(decisionCard('Olli Saarinen')).getByRole('button', { name: 'Accept recommendation' }))
    expect(outcomeOf('Olli Saarinen')).toHaveTextContent('Proposed: Sofia Nieminen')
    expect(outcomeOf('Olli Saarinen')).toHaveTextContent('Recommended')
  })

  it('flags two choices that cannot both fit and blocks approval until one changes', async () => {
    const user = userEvent.setup()
    renderApp()
    await reportScenario(user, 'Anna is sick next Thursday')

    await user.click(within(decisionCard('Hannele Rantanen')).getByRole('button', { name: 'Choose Kaisa Järvinen' }))
    expect(outcomeOf('Hannele Rantanen')).toHaveTextContent('Proposed: Kaisa Järvinen')
    expect(screen.getByRole('button', { name: 'Approve 2 changes' })).toBeEnabled()

    await user.click(within(decisionCard('Olli Saarinen')).getByRole('button', { name: 'Choose Kaisa Järvinen' }))
    expect(outcomeOf('Hannele Rantanen')).toHaveTextContent('Conflict: Kaisa Järvinen no longer fits the plan')
    expect(outcomeOf('Olli Saarinen')).toHaveTextContent('Conflict: Kaisa Järvinen no longer fits the plan')
    expect(outcomeOf('Olli Saarinen')).toHaveTextContent('no 30-min break')
    expect(timelineLabels('Kaisa Järvinen')).toContain('12:15–15:15, Olli Saarinen, Proposed, breaks rules')
    expect(screen.getByRole('button', { name: 'Approve 2 changes' })).toBeDisabled()
    expect(screen.getByRole('region', { name: 'Review and approve' })).toHaveTextContent('2 choices no longer fit the plan')
    expect(screen.getByRole('region', { name: 'Plan status' })).toHaveTextContent('2 choices no longer fit the plan')

    await user.click(within(screen.getByRole('region', { name: 'Plan status' })).getByRole('button', { name: 'Go to review' }))
    expect(screen.getByRole('heading', { name: 'Review and approve' })).toHaveFocus()

    await user.click(within(decisionCard('Olli Saarinen')).getByRole('button', { name: 'Accept recommendation' }))
    expect(outcomeOf('Olli Saarinen')).toHaveTextContent('Proposed: Sofia Nieminen')
    expect(outcomeOf('Hannele Rantanen')).toHaveTextContent('Proposed: Kaisa Järvinen')
    expect(screen.getByRole('button', { name: 'Approve 2 changes' })).toBeEnabled()
  })

  it('leaves an appointment unresolved on request', async () => {
    const user = userEvent.setup()
    renderApp()
    await reportScenario(user, 'Anna is sick on Thursday')

    await user.click(within(decisionCard('Olli Saarinen')).getByRole('button', { name: 'Leave unresolved' }))

    expect(outcomeOf('Olli Saarinen')).toHaveTextContent('Unresolved')
    expect(outcomeOf('Olli Saarinen')).toHaveTextContent('Left unresolved by the supervisor')
    expect(timelineLabels('Anna Virtanen')).toContain('12:15–15:15, Olli Saarinen, Unresolved')
    expect(timelineLabels('Sofia Nieminen')).not.toContain('12:15–15:15, Olli Saarinen, Proposed')
    expect(screen.getByRole('region', { name: 'Review and approve' })).toHaveTextContent('1 reassigned, 1 unresolved')
  })

  it('requires a reason and an explicit confirmation for a manual override', async () => {
    const user = userEvent.setup()
    renderApp()
    await reportScenario(user, 'Anna is sick on Thursday')

    await user.click(within(decisionCard('Hannele Rantanen')).getByRole('button', { name: 'Override with Elina Heikkinen' }))
    const dialog = screen.getByRole('dialog', { name: 'Override with Elina Heikkinen' })
    expect(dialog).toHaveTextContent('Allergic to cats (property has 2 cats)')
    const confirm = within(dialog).getByRole('button', { name: 'Confirm override' })
    expect(confirm).toBeDisabled()
    await user.type(within(dialog).getByLabelText('Reason for override'), 'Cats stay in the bedroom during the visit')
    expect(confirm).toBeDisabled()
    await user.click(within(dialog).getByRole('checkbox'))
    expect(confirm).toBeEnabled()
    await user.click(confirm)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(outcomeOf('Hannele Rantanen')).toHaveTextContent('Manual override: Elina Heikkinen')
    expect(outcomeOf('Hannele Rantanen')).toHaveTextContent('Cats stay in the bedroom during the visit')
    expect(outcomeOf('Hannele Rantanen')).toHaveTextContent('Allergic to cats (property has 2 cats)')
    expect(timelineLabels('Elina Heikkinen')).toContain('08:30–11:30, Hannele Rantanen, Proposed, breaks rules')
    expect(screen.getByRole('button', { name: 'Approve 2 changes' })).toBeEnabled()
  })

  it('approves after confirmation, then shows the change summary and the reassigned schedule', async () => {
    const user = userEvent.setup()
    renderApp()
    await reportScenario(user, 'Anna is sick on Thursday')

    await user.click(screen.getByRole('button', { name: 'Approve 2 changes' }))
    const confirmation = screen.getByRole('alertdialog', { name: 'Approve 2 changes?' })
    expect(confirmation).toHaveTextContent('No real email or SMS is sent')
    await user.click(within(confirmation).getByRole('button', { name: 'Approve 2 changes' }))

    const summary = screen.getByRole('region', { name: 'Change summary' })
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
    expect(within(within(summary).getByRole('list', { name: 'Changes' })).getAllByRole('listitem').map((change) => change.textContent)).toEqual([
      expect.stringMatching(/Hannele Rantanen.*Anna Virtanen → Mika Korhonen/),
      expect.stringMatching(/Olli Saarinen.*Anna Virtanen → Sofia Nieminen/),
    ])
    expect(summary).toHaveTextContent('6 simulated notifications')

    await user.click(within(summary).getByRole('button', { name: 'View in schedule' }))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Schedule')
    expect(screen.getByRole('heading', { level: 2, name: '7.12.2026 – 13.12.2026' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nothing needs attention' })).toBeInTheDocument()
    const mikaRow = screen.getByRole('rowheader', { name: /Mika Korhonen/ }).closest('tr')
    if (!mikaRow) throw new Error('No row for Mika')
    const block = within(mikaRow).getByRole('button', { name: 'Hannele Rantanen, 08:30–11:30, Reassigned' })
    expect(block).toHaveTextContent('Originally Anna Virtanen')
  })

  it('keeps Ville’s window job unresolved and still lets the supervisor approve it', async () => {
    const user = userEvent.setup()
    renderApp()
    await reportScenario(user, 'Ville is sick on Wednesday')

    expect(outcomeOf('Anu Hyvönen')).toHaveTextContent('Unresolved')
    expect(outcomeOf('Anu Hyvönen')).toHaveTextContent('No feasible replacement')
    expect(within(decisionCard('Anu Hyvönen')).queryByRole('table', { name: /Top candidates/ })).not.toBeInTheDocument()
    expect(timelineLabels('Ville Lindholm')).toContain('10:00–13:00, Anu Hyvönen, Unresolved')

    await user.click(screen.getByRole('button', { name: 'Approve 1 change' }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Approve 1 change' }))

    const summary = screen.getByRole('region', { name: 'Change summary' })
    expect(summary).toHaveTextContent('Unresolved')
    expect(summary).toHaveTextContent('No feasible replacement')
  })

  it('keeps supervisor decisions after a remount on the same storage', async () => {
    const user = userEvent.setup()
    const storage = memoryStorage()
    renderApp(storage)
    await reportScenario(user, 'Anna is sick on Thursday')
    await user.click(within(decisionCard('Olli Saarinen')).getByRole('button', { name: 'Choose Juha Laine' }))

    cleanup()
    renderApp(storage)
    await user.click(mainNavButton('Recovery'))

    expect(outcomeOf('Olli Saarinen')).toHaveTextContent('Proposed: Juha Laine')
    expect(outcomeOf('Olli Saarinen')).toHaveTextContent('Your choice')
  })
})
