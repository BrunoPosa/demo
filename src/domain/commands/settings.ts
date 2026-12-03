import type { Database, ScoringWeights, Settings } from '../model'
import type { CommandResult } from './recovery'

type ThresholdKey = Exclude<keyof Settings, 'weights'>

const THRESHOLD_KEYS: ReadonlyArray<ThresholdKey> = [
  'dailyHardLimitMin',
  'dailyOvertimeWarningMin',
  'breakRequiredAfterMin',
  'minBreakMin',
  'minDailyRestMin',
  'weeklyOvertimeWarningMin',
  'weeklyHardLimitMin',
  'travelScoreZeroAtMin',
]

const WEIGHT_KEYS: ReadonlyArray<keyof ScoringWeights> = ['familiarity', 'disruption', 'travel', 'capacity', 'preference']

function settingsError(settings: Settings): string | undefined {
  if (!THRESHOLD_KEYS.every((key) => Number.isInteger(settings[key]) && settings[key] > 0)) {
    return 'Each threshold must be a positive whole number of minutes.'
  }
  if (settings.dailyOvertimeWarningMin > settings.dailyHardLimitMin) {
    return 'The daily overtime warning must not be above the daily hard limit.'
  }
  if (settings.weeklyOvertimeWarningMin > settings.weeklyHardLimitMin) {
    return 'The weekly overtime warning must not be above the weekly hard limit.'
  }
  const weights = WEIGHT_KEYS.map((key) => settings.weights[key])
  if (!weights.every((weight) => Number.isInteger(weight) && weight >= 0 && weight <= 100)) {
    return 'Each weight must be a whole number from 0 to 100.'
  }
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0)
  if (weightTotal !== 100) return `Weights must add up to 100 (now ${weightTotal}).`
  return undefined
}

/** Scores are weighted percentages, so the weights must total 100 for a score to stay on its 0–100 scale. */
export function updateSettings(db: Database, input: { settings: Settings }): CommandResult {
  const error = settingsError(input.settings)
  return error ? { ok: false, error } : { ok: true, db: { ...db, settings: input.settings } }
}
