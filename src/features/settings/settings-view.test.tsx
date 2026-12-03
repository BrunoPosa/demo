import { render, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from '@/app/App'
import { AppStateProvider } from '@/app/app-state'
import { memoryStorage } from '@/data/memory-storage'
import { DATABASE_KEY } from '@/data/repository'
import { DEFAULT_SETTINGS } from '@/data/seed'
import type { Database } from '@/domain/model'

async function openSettings(user: UserEvent) {
  const storage = memoryStorage()
  render(
    <AppStateProvider storage={storage}>
      <App />
    </AppStateProvider>,
  )
  await user.click(within(screen.getByRole('navigation', { name: 'Records' })).getByRole('button', { name: 'Settings' }))
  return storage
}

function savedSettings(storage: Storage) {
  const db: Database = JSON.parse(storage.getItem(DATABASE_KEY) ?? '{}')
  return db.settings
}

async function replaceValue(user: UserEvent, label: string | RegExp, value: string) {
  const input = screen.getByLabelText(label)
  await user.clear(input)
  await user.type(input, value)
}

describe('Settings', () => {
  it('shows each threshold with its unit and source, and says it is not a compliance engine', async () => {
    const user = userEvent.setup()
    await openSettings(user)

    expect(screen.getByText(/not a complete compliance engine/)).toBeInTheDocument()
    const dailyLimit = screen.getByRole('row', { name: /Daily working time limit/ })
    expect(within(dailyLimit).getByRole('spinbutton')).toHaveValue(9)
    expect(dailyLimit).toHaveTextContent('hours')
    expect(dailyLimit).toHaveTextContent('TES §8.1')
    expect(screen.getByRole('row', { name: /Daily rest at least/ })).toHaveTextContent('TES §8.5')
    expect(screen.getByRole('row', { name: /Pet allergy conflict/ })).toHaveTextContent('Always on')
  })

  it('saves changed thresholds and weights in minutes', async () => {
    const user = userEvent.setup()
    const storage = await openSettings(user)

    await replaceValue(user, /Daily working time limit/, '10')
    await replaceValue(user, 'Familiarity', '40')
    await replaceValue(user, 'Preference / workload', '0')
    await user.click(screen.getByRole('button', { name: 'Save settings' }))

    expect(screen.getByText('Settings saved. Recommendations now use these values.')).toBeInTheDocument()
    expect(savedSettings(storage)).toEqual({
      ...DEFAULT_SETTINGS,
      dailyHardLimitMin: 600,
      weights: { ...DEFAULT_SETTINGS.weights, familiarity: 40, preference: 0 },
    })
  })

  it('shows the restored values after Restore demo data, so a later save cannot write stale settings back', async () => {
    const user = userEvent.setup()
    const storage = await openSettings(user)
    await replaceValue(user, /Daily working time limit/, '10')
    await user.click(screen.getByRole('button', { name: 'Save settings' }))

    await user.click(screen.getByRole('button', { name: 'Restore demo data' }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Restore demo data' }))

    expect(screen.getByLabelText(/Daily working time limit/)).toHaveValue(9)
    expect(screen.queryByText('Settings saved. Recommendations now use these values.')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save settings' }))
    expect(savedSettings(storage)).toEqual(DEFAULT_SETTINGS)
  })

  it('refuses weights that do not add up to 100 and keeps the saved values', async () => {
    const user = userEvent.setup()
    const storage = await openSettings(user)

    await replaceValue(user, 'Familiarity', '35')
    expect(screen.getByText('Total 105')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Save settings' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Weights must add up to 100 (now 105).')
    expect(savedSettings(storage)).toEqual(DEFAULT_SETTINGS)
  })
})
