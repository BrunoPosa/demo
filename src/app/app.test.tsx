import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { memoryStorage } from '@/data/memory-storage'
import App from './App'
import { AppStateProvider } from './app-state'

function renderApp() {
  render(
    <AppStateProvider storage={memoryStorage()}>
      <App />
    </AppStateProvider>,
  )
}

function mainNavButton(name: string) {
  const mainNav = screen.getByRole('navigation', { name: 'Main' })
  return within(mainNav).getByRole('button', { name })
}

describe('App', () => {
  it('shows the Vuoro product name in the banner', () => {
    renderApp()

    expect(screen.getByRole('banner')).toHaveTextContent('Vuoro')
  })

  it('opens on the Schedule view', () => {
    renderApp()

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Schedule')
    expect(mainNavButton('Schedule')).toHaveAttribute('aria-current', 'page')
    expect(mainNavButton('Recovery')).not.toHaveAttribute('aria-current')
    expect(mainNavButton('History')).not.toHaveAttribute('aria-current')
  })

  it('switches views from the main navigation', async () => {
    const user = userEvent.setup()
    renderApp()

    await user.click(mainNavButton('Recovery'))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Recovery')
    expect(mainNavButton('Recovery')).toHaveAttribute('aria-current', 'page')
    expect(mainNavButton('Schedule')).not.toHaveAttribute('aria-current')

    await user.click(mainNavButton('History'))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Change History')
    expect(mainNavButton('History')).toHaveAttribute('aria-current', 'page')
    expect(mainNavButton('Recovery')).not.toHaveAttribute('aria-current')

    await user.click(mainNavButton('Schedule'))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Schedule')
    expect(mainNavButton('Schedule')).toHaveAttribute('aria-current', 'page')
  })
})
