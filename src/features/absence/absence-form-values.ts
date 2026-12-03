import { DEMO_NOW, SUPERVISOR_NAME, type DemoScenario } from '@/data/seed'
import type { ReportAbsenceInput } from '@/domain/commands/recovery'
import { isClockTime, isIsoDate } from '@/domain/date-time'
import { ABSENCE_REASON_LABEL, type AbsenceReason } from '@/domain/model'

/** What the absence form holds: raw control values, narrowed only on submit. */
export type AbsenceFormValues = {
  employeeId: string
  startDate: string
  endDate: string
  hasSpecificHours: boolean
  startTime: string
  endTime: string
  reason: string
  isChecked: boolean
  verificationMethod: 'certificate_seen' | 'supervisor_approved'
  checkedBy: string
}

/** A demo scenario fills every field; reporting from a schedule row fills only the employee. */
export type AbsencePrefill = Partial<DemoScenario['absence']>

export function initialAbsenceFormValues(prefill?: AbsencePrefill): AbsenceFormValues {
  const today = DEMO_NOW.slice(0, 10)
  return {
    employeeId: prefill?.employeeId ?? '',
    startDate: prefill?.startDate ?? today,
    endDate: prefill?.endDate ?? today,
    hasSpecificHours: false,
    startTime: '',
    endTime: '',
    reason: prefill?.reason ?? 'sick_leave',
    isChecked: false,
    verificationMethod: 'certificate_seen',
    checkedBy: SUPERVISOR_NAME,
  }
}

function isAbsenceReason(text: string): text is AbsenceReason {
  return Object.hasOwn(ABSENCE_REASON_LABEL, text)
}

/** Shape checks only; date order and the rest are the reportAbsence command's rules. */
export function toReportAbsenceInput(
  values: AbsenceFormValues,
): { ok: true; input: ReportAbsenceInput } | { ok: false; error: string } {
  const { startDate, endDate, startTime, endTime, reason } = values
  if (!isIsoDate(startDate)) return { ok: false, error: 'Enter a valid start date.' }
  if (!isIsoDate(endDate)) return { ok: false, error: 'Enter a valid end date.' }
  if (!isAbsenceReason(reason)) return { ok: false, error: 'Choose a category.' }
  if (values.hasSpecificHours && !(isClockTime(startTime) && isClockTime(endTime))) {
    return { ok: false, error: 'Enter both a start time and an end time, or turn off specific hours.' }
  }
  const checkedBy = values.checkedBy.trim()
  if (values.isChecked && checkedBy === '') return { ok: false, error: 'Enter who checked the absence.' }

  return {
    ok: true,
    input: {
      employeeId: values.employeeId,
      startDate,
      ...(values.hasSpecificHours && isClockTime(startTime) ? { startTime } : {}),
      endDate,
      ...(values.hasSpecificHours && isClockTime(endTime) ? { endTime } : {}),
      reason,
      ...(values.isChecked ? { verification: { method: values.verificationMethod, by: checkedBy } } : {}),
    },
  }
}
