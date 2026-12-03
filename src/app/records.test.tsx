import { render, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from '@/app/App'
import { AppStateProvider } from '@/app/app-state'
import { memoryStorage } from '@/data/memory-storage'
import { DATABASE_KEY } from '@/data/repository'
import { createSeedDatabase } from '@/data/seed'
import type { Database } from '@/domain/model'

function renderApp(db?: Database) {
  const storage = memoryStorage(db ? { [DATABASE_KEY]: JSON.stringify(db) } : {})
  render(
    <AppStateProvider storage={storage}>
      <App />
    </AppStateProvider>,
  )
  return storage
}

async function openRecords(user: UserEvent, name: 'Employees' | 'Customers') {
  await user.click(within(screen.getByRole('navigation', { name: 'Records' })).getByRole('button', { name }))
}

function savedDatabase(storage: Storage): Database {
  return JSON.parse(storage.getItem(DATABASE_KEY) ?? '{}')
}

describe('Employees', () => {
  it('states the impact, deletes only after confirmation and sends the jobs to Needs attention', async () => {
    const user = userEvent.setup()
    const storage = renderApp()
    await openRecords(user, 'Employees')
    const table = screen.getByRole('table', { name: 'Employees' })
    expect(screen.getByRole('button', { name: 'Nothing needs attention' })).toBeInTheDocument()

    await user.click(within(table).getByRole('button', { name: 'Delete Mika Korhonen' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Delete Mika Korhonen?' })
    expect(dialog).toHaveTextContent(/\d+ scheduled appointments will lose Mika Korhonen and show in Needs attention/)
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(within(table).getByRole('rowheader', { name: /Mika Korhonen/ })).toBeInTheDocument()
    expect(within(table).getByRole('button', { name: 'Delete Mika Korhonen' })).toHaveFocus()

    await user.click(within(table).getByRole('button', { name: 'Delete Mika Korhonen' }))
    await user.click(screen.getByRole('button', { name: 'Delete Mika Korhonen' }))

    expect(within(table).queryByRole('rowheader', { name: /Mika Korhonen/ })).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(/Mika Korhonen was deleted\. \d+ of their appointments now need attention\./)
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
    expect(screen.getByRole('button', { name: /need attention/ })).toBeInTheDocument()
    expect(savedDatabase(storage).employees.some((employee) => employee.id === 'E-02')).toBe(false)
  })

  it('shows a friendly empty state when every employee is deleted', async () => {
    const user = userEvent.setup()
    renderApp({ ...createSeedDatabase(), employees: [] })
    await openRecords(user, 'Employees')

    expect(screen.getByRole('heading', { name: 'No employees' })).toBeInTheDocument()
    expect(screen.getByText(/Restore demo data/, { selector: 'strong' })).toBeInTheDocument()
  })
})

describe('Schedule without employees', () => {
  it('explains the empty schedule instead of showing an empty grid', () => {
    renderApp({ ...createSeedDatabase(), employees: [] })

    expect(screen.getByRole('heading', { name: 'No employees to schedule' })).toBeInTheDocument()
    expect(screen.queryByRole('table', { name: /Employee schedule/ })).not.toBeInTheDocument()
  })
})

describe('Customers', () => {
  it('names the cascade before deleting a customer with their properties and appointments', async () => {
    const user = userEvent.setup()
    const storage = renderApp()
    await openRecords(user, 'Customers')
    const seed = createSeedDatabase()
    const propertyIds = seed.properties.filter((property) => property.customerId === 'C-05').map((property) => property.id)
    const customerName = seed.customers.find((customer) => customer.id === 'C-05')?.name ?? ''

    await user.click(screen.getByRole('button', { name: `Delete ${customerName}` }))
    const dialog = screen.getByRole('alertdialog', { name: `Delete ${customerName}?` })
    expect(dialog).toHaveTextContent(/This also deletes 1 property, 1 agreement and \d+ appointments\./)
    await user.click(within(dialog).getByRole('button', { name: `Delete ${customerName}` }))

    expect(screen.queryByRole('rowheader', { name: customerName })).not.toBeInTheDocument()
    const saved = savedDatabase(storage)
    expect(saved.customers.some((customer) => customer.id === 'C-05')).toBe(false)
    expect(saved.appointments.some((appointment) => propertyIds.includes(appointment.propertyId))).toBe(false)
  })

  it('shows a customer with no contact details on file', async () => {
    const user = userEvent.setup()
    renderApp()
    await openRecords(user, 'Customers')

    expect(screen.getAllByText('No contact details on file').length).toBeGreaterThan(0)
  })

  it('shows a friendly empty state when every customer is deleted', async () => {
    const user = userEvent.setup()
    renderApp({ ...createSeedDatabase(), customers: [], properties: [], agreements: [], appointments: [] })
    await openRecords(user, 'Customers')

    expect(screen.getByRole('heading', { name: 'No customers' })).toBeInTheDocument()
  })
})

describe('Restore demo data', () => {
  it('asks first, then brings back the seed without a reload and keeps preferences', async () => {
    const user = userEvent.setup()
    const storage = renderApp({ ...createSeedDatabase(), employees: [] })
    storage.setItem('vuoro:preferences', JSON.stringify({ isAttentionRailOpen: false }))
    await openRecords(user, 'Employees')

    await user.click(screen.getByRole('button', { name: 'Restore demo data' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Restore demo data?' })
    expect(dialog).toHaveTextContent('All current changes will be lost')
    await user.click(within(dialog).getByRole('button', { name: 'Restore demo data' }))

    expect(screen.getByRole('table', { name: 'Employees' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Demo data restored.')
    expect(savedDatabase(storage)).toEqual(createSeedDatabase())
    expect(storage.getItem('vuoro:preferences')).toBe(JSON.stringify({ isAttentionRailOpen: false }))
  })
})

describe('Loading saved data', () => {
  it('says so visibly when saved data could not be read', () => {
    const storage = memoryStorage({ [DATABASE_KEY]: '{not json' })
    render(
      <AppStateProvider storage={storage}>
        <App />
      </AppStateProvider>,
    )

    expect(screen.getByRole('status')).toHaveTextContent('Saved data could not be read, so the demo data was loaded instead.')
  })
})
