import { useId, useState, type FormEvent } from 'react'
import { useAppState } from '@/app/use-app-state'
import { Button } from '@/components/ui/button'
import { updateSettings } from '@/domain/commands/settings'
import type { ScoringWeights, Settings } from '@/domain/model'
import { FACTOR_LABEL } from '@/domain/scheduling/scoring'

type ThresholdKey = Exclude<keyof Settings, 'weights'>

type ThresholdField = { key: ThresholdKey; label: string; unit: 'h' | 'min'; kind: 'Hard' | 'Warning' | 'Scoring'; source: string }

const THRESHOLD_FIELDS: ReadonlyArray<ThresholdField> = [
  { key: 'dailyHardLimitMin', label: 'Daily working time limit (no consent recorded)', unit: 'h', kind: 'Hard', source: 'TES §8.1' },
  { key: 'dailyOvertimeWarningMin', label: 'Daily overtime, requires employee consent', unit: 'h', kind: 'Warning', source: 'TES §8.9' },
  {
    key: 'breakRequiredAfterMin',
    label: 'Break needed when the working day is longer than',
    unit: 'h',
    kind: 'Hard',
    source: 'Working Time Act (shortened by agreement); brief',
  },
  {
    key: 'minBreakMin',
    label: 'Shortest break between locations',
    unit: 'min',
    kind: 'Hard',
    source: 'Working Time Act (shortened by agreement); brief',
  },
  { key: 'minDailyRestMin', label: 'Daily rest at least', unit: 'h', kind: 'Hard', source: 'TES §8.5' },
  { key: 'weeklyOvertimeWarningMin', label: 'Weekly overtime', unit: 'h', kind: 'Warning', source: 'TES §8.9' },
  { key: 'weeklyHardLimitMin', label: 'Weekly working time limit', unit: 'h', kind: 'Hard', source: 'TES §8.1' },
  { key: 'travelScoreZeroAtMin', label: 'Additional travel that scores 0', unit: 'min', kind: 'Scoring', source: 'Demo scoring model' },
]

const WEIGHT_KEYS: ReadonlyArray<keyof ScoringWeights> = ['familiarity', 'disruption', 'travel', 'capacity', 'preference']

const FIXED_RULES: ReadonlyArray<{ rule: string; kind: 'Hard' | 'Warning'; source: string }> = [
  { rule: 'Overlapping assignments', kind: 'Hard', source: '—' },
  { rule: 'During a recorded absence', kind: 'Hard', source: '—' },
  { rule: 'Outside availability window', kind: 'Hard', source: '—' },
  { rule: 'Missing required skill', kind: 'Hard', source: '—' },
  { rule: 'Pet allergy conflict', kind: 'Hard', source: '—' },
  { rule: 'Not enough time to travel between stops', kind: 'Hard', source: 'Travel model (physically impossible)' },
  { rule: 'Weekly hours above contracted hours', kind: 'Warning', source: 'Employment contract' },
]

type FormValues = Record<ThresholdKey | keyof ScoringWeights, string>

function hoursOrMinutes(key: ThresholdKey): 'h' | 'min' {
  return THRESHOLD_FIELDS.find((field) => field.key === key)?.unit ?? 'min'
}

function toFormValues(settings: Settings): FormValues {
  const shown = (key: ThresholdKey) => String(hoursOrMinutes(key) === 'h' ? settings[key] / 60 : settings[key])
  return {
    dailyHardLimitMin: shown('dailyHardLimitMin'),
    dailyOvertimeWarningMin: shown('dailyOvertimeWarningMin'),
    breakRequiredAfterMin: shown('breakRequiredAfterMin'),
    minBreakMin: shown('minBreakMin'),
    minDailyRestMin: shown('minDailyRestMin'),
    weeklyOvertimeWarningMin: shown('weeklyOvertimeWarningMin'),
    weeklyHardLimitMin: shown('weeklyHardLimitMin'),
    travelScoreZeroAtMin: shown('travelScoreZeroAtMin'),
    familiarity: String(settings.weights.familiarity),
    disruption: String(settings.weights.disruption),
    travel: String(settings.weights.travel),
    capacity: String(settings.weights.capacity),
    preference: String(settings.weights.preference),
  }
}

function toSettings(values: FormValues): Settings {
  // Number('') is 0, which updateSettings rejects, so a cleared field cannot slip through.
  const minutes = (key: ThresholdKey) => (hoursOrMinutes(key) === 'h' ? Math.round(Number(values[key]) * 60) : Number(values[key]))
  return {
    dailyHardLimitMin: minutes('dailyHardLimitMin'),
    dailyOvertimeWarningMin: minutes('dailyOvertimeWarningMin'),
    breakRequiredAfterMin: minutes('breakRequiredAfterMin'),
    minBreakMin: minutes('minBreakMin'),
    minDailyRestMin: minutes('minDailyRestMin'),
    weeklyOvertimeWarningMin: minutes('weeklyOvertimeWarningMin'),
    weeklyHardLimitMin: minutes('weeklyHardLimitMin'),
    travelScoreZeroAtMin: minutes('travelScoreZeroAtMin'),
    weights: {
      familiarity: Number(values.familiarity),
      disruption: Number(values.disruption),
      travel: Number(values.travel),
      capacity: Number(values.capacity),
      preference: Number(values.preference),
    },
  }
}

type SaveResult = { tone: 'success' | 'error'; text: string }

export function SettingsView() {
  const { db, runCommand } = useAppState()
  const [values, setValues] = useState(() => toFormValues(db.settings))
  const [saveResult, setSaveResult] = useState<SaveResult>()
  const thresholdsId = useId()
  const weightsId = useId()
  const weightTotal = WEIGHT_KEYS.reduce((sum, key) => sum + Number(values[key]), 0)

  function change(key: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [key]: value }))
    setSaveResult(undefined)
  }

  function save(event: FormEvent) {
    event.preventDefault()
    const result = runCommand((current) => updateSettings(current, { settings: toSettings(values) }))
    setSaveResult(
      result.ok
        ? { tone: 'success', text: 'Settings saved. Recommendations now use these values.' }
        : { tone: 'error', text: result.error },
    )
  }

  return (
    <form onSubmit={save} className="mt-6 flex max-w-4xl flex-col gap-8">
      <p className="rounded-md border border-amber-600/40 bg-amber-50 px-3 py-2 text-sm text-amber-950">
        These are simplified scheduling rules derived from the TES and the Working Time Act, not a complete compliance
        engine. Travel times are demo estimates.
      </p>

      <section aria-labelledby={thresholdsId}>
        <h2 id={thresholdsId} className="font-heading text-xl font-bold">Working-time rules</h2>
        <table className="mt-3 w-full border-collapse text-left text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="py-2 pr-4 font-medium">Rule</th>
              <th scope="col" className="py-2 pr-4 font-medium">Type</th>
              <th scope="col" className="py-2 pr-4 font-medium">Value</th>
              <th scope="col" className="py-2 font-medium">Source</th>
            </tr>
          </thead>
          <tbody>
            {THRESHOLD_FIELDS.map(({ key, label, unit, kind, source }) => (
              <tr key={key} className="border-t">
                <th scope="row" className="py-2 pr-4 font-medium">
                  <label htmlFor={`setting-${key}`}>{label}</label>
                </th>
                <td className="py-2 pr-4">{kind}</td>
                <td className="py-2 pr-4 whitespace-nowrap">
                  <input
                    id={`setting-${key}`}
                    type="number"
                    inputMode="decimal"
                    min={1}
                    step={unit === 'h' ? 0.5 : 1}
                    value={values[key]}
                    onChange={(event) => change(key, event.target.value)}
                    aria-describedby={`setting-${key}-unit`}
                    className="h-8 w-20 rounded-md border border-input px-2 text-right tabular-nums"
                  />{' '}
                  <span id={`setting-${key}-unit`}>{unit === 'h' ? 'hours' : 'minutes'}</span>
                </td>
                <td className="py-2 text-muted-foreground">{source}</td>
              </tr>
            ))}
            {FIXED_RULES.map(({ rule, kind, source }) => (
              <tr key={rule} className="border-t">
                <th scope="row" className="py-2 pr-4 font-medium">{rule}</th>
                <td className="py-2 pr-4">{kind}</td>
                <td className="py-2 pr-4 text-muted-foreground">Always on</td>
                <td className="py-2 text-muted-foreground">{source}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-labelledby={weightsId}>
        <h2 id={weightsId} className="font-heading text-xl font-bold">Recommendation weights</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Each factor scores 0–100 and counts by its weight. Weights must add up to 100. Source: demo scoring model.
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-4">
          {WEIGHT_KEYS.map((key) => (
            <label key={key} className="flex flex-col gap-1 text-sm font-medium">
              {FACTOR_LABEL[key]}
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                step={1}
                value={values[key]}
                onChange={(event) => change(key, event.target.value)}
                className="h-8 w-20 rounded-md border border-input px-2 text-right tabular-nums"
              />
            </label>
          ))}
          <p className={weightTotal === 100 ? 'pb-1.5 text-sm text-muted-foreground' : 'pb-1.5 text-sm font-semibold text-destructive'}>
            Total {weightTotal}
          </p>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit">Save settings</Button>
        <div role="status">
          {saveResult?.tone === 'success' && <p className="text-sm text-emerald-800">{saveResult.text}</p>}
        </div>
        <div role="alert">
          {saveResult?.tone === 'error' && <p className="text-sm font-semibold text-destructive">{saveResult.text}</p>}
        </div>
      </div>
    </form>
  )
}
