import { describe, expect, it } from 'vitest'
import { initialAbsenceFormValues, toReportAbsenceInput, type AbsenceFormValues } from './absence-form-values'

function annaThursday(changes: Partial<AbsenceFormValues> = {}): AbsenceFormValues {
  return {
    ...initialAbsenceFormValues({ employeeId: 'E-01', startDate: '2026-12-10', endDate: '2026-12-10', reason: 'sick_leave' }),
    ...changes,
  }
}

describe('initialAbsenceFormValues', () => {
  it('starts an empty form on the demo clock date with the supervisor as checker', () => {
    expect(initialAbsenceFormValues()).toEqual({
      employeeId: '',
      startDate: '2026-12-07',
      endDate: '2026-12-07',
      hasSpecificHours: false,
      startTime: '',
      endTime: '',
      reason: 'sick_leave',
      isChecked: false,
      verificationMethod: 'certificate_seen',
      checkedBy: 'Sari Mäkinen',
    })
  })
})

describe('toReportAbsenceInput', () => {
  it('reports a whole-day absence without times or verification', () => {
    expect(toReportAbsenceInput(annaThursday({ startTime: '12:00', endTime: '18:00' }))).toEqual({
      ok: true,
      input: { employeeId: 'E-01', startDate: '2026-12-10', endDate: '2026-12-10', reason: 'sick_leave' },
    })
  })

  it('includes both times when specific hours are on', () => {
    expect(toReportAbsenceInput(annaThursday({ hasSpecificHours: true, startTime: '12:00', endTime: '18:00' }))).toEqual({
      ok: true,
      input: { employeeId: 'E-01', startDate: '2026-12-10', startTime: '12:00', endDate: '2026-12-10', endTime: '18:00', reason: 'sick_leave' },
    })
  })

  it('requires both times when specific hours are on', () => {
    const result = toReportAbsenceInput(annaThursday({ hasSpecificHours: true, startTime: '12:00' }))

    expect(result.ok).toBe(false)
  })

  it('rejects a missing or malformed date', () => {
    expect(toReportAbsenceInput(annaThursday({ startDate: '' })).ok).toBe(false)
    expect(toReportAbsenceInput(annaThursday({ endDate: '2026-02-30' })).ok).toBe(false)
  })

  it('includes verification with a trimmed checker name only when the check box is on', () => {
    const unchecked = toReportAbsenceInput(annaThursday({ verificationMethod: 'supervisor_approved', checkedBy: 'Someone' }))
    expect(unchecked.ok && 'verification' in unchecked.input).toBe(false)
    expect(
      toReportAbsenceInput(annaThursday({ isChecked: true, verificationMethod: 'supervisor_approved', checkedBy: '  Sari Mäkinen ' })),
    ).toMatchObject({ ok: true, input: { verification: { method: 'supervisor_approved', by: 'Sari Mäkinen' } } })
  })

  it('requires a checker name when the absence is marked checked', () => {
    expect(toReportAbsenceInput(annaThursday({ isChecked: true, checkedBy: ' ' })).ok).toBe(false)
  })

  it('rejects an unknown category', () => {
    expect(toReportAbsenceInput(annaThursday({ reason: 'holiday' })).ok).toBe(false)
  })
})
