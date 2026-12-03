import { describe, expect, it } from 'vitest'
import { createSeedDatabase, DEFAULT_SETTINGS } from '@/data/seed'
import type { Settings } from '../model'
import { updateSettings } from './settings'

function withChanges(changes: Partial<Settings>): Settings {
  return { ...DEFAULT_SETTINGS, ...changes }
}

describe('updateSettings', () => {
  it('stores valid thresholds and weights', () => {
    const settings = withChanges({
      dailyHardLimitMin: 600,
      weights: { familiarity: 40, disruption: 20, travel: 20, capacity: 10, preference: 10 },
    })
    const result = updateSettings(createSeedDatabase(), { settings })

    expect(result.ok && result.db.settings).toEqual(settings)
  })

  it('refuses weights that do not add up to 100', () => {
    const result = updateSettings(createSeedDatabase(), {
      settings: withChanges({ weights: { ...DEFAULT_SETTINGS.weights, familiarity: 31 } }),
    })

    expect(result).toEqual({ ok: false, error: 'Weights must add up to 100 (now 101).' })
  })

  it('refuses a warning threshold above its hard limit', () => {
    expect(updateSettings(createSeedDatabase(), { settings: withChanges({ dailyOvertimeWarningMin: 9 * 60 + 1 }) })).toEqual({
      ok: false,
      error: 'The daily overtime warning must not be above the daily hard limit.',
    })
    expect(updateSettings(createSeedDatabase(), { settings: withChanges({ weeklyOvertimeWarningMin: 46 * 60 }) })).toEqual({
      ok: false,
      error: 'The weekly overtime warning must not be above the weekly hard limit.',
    })
  })

  it('refuses thresholds that are not positive whole minutes', () => {
    for (const minBreakMin of [0, -30, 12.5, Number.NaN]) {
      expect(updateSettings(createSeedDatabase(), { settings: withChanges({ minBreakMin }) }).ok).toBe(false)
    }
  })

  it('refuses negative or fractional weights', () => {
    const result = updateSettings(createSeedDatabase(), {
      settings: withChanges({ weights: { familiarity: 110, disruption: -10, travel: 0, capacity: 0, preference: 0 } }),
    })

    expect(result).toEqual({ ok: false, error: 'Each weight must be a whole number from 0 to 100.' })
  })
})
