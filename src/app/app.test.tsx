import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App', () => {
  it('shows the Vuoro product name in the banner', () => {
    render(<App />)

    expect(screen.getByRole('banner')).toHaveTextContent('Vuoro')
  })
})
