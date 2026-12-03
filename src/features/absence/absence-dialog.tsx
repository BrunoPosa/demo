import { useId, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { useAppState } from '@/app/use-app-state'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { SEEDED_WEEK_STARTS } from '@/data/seed'
import { CustomerName } from '@/components/shared/customer-name'
import { activeDraft, appointmentsAffectedBy, reportAbsence, type AbsenceWindow } from '@/domain/commands/recovery'
import { addDays, formatShortDate, isClockTime, isIsoDate } from '@/domain/date-time'
import { appointmentContext } from '@/domain/lookups'
import { ABSENCE_REASON_LABEL, employeeName } from '@/domain/model'
import { initialAbsenceFormValues, toReportAbsenceInput, type AbsenceFormValues, type AbsencePrefill } from './absence-form-values'

const FIRST_SEEDED_DATE = SEEDED_WEEK_STARTS[0]
const LAST_SEEDED_DATE = addDays(SEEDED_WEEK_STARTS[SEEDED_WEEK_STARTS.length - 1], 6)

const VERIFICATION_OPTIONS = [
  { method: 'certificate_seen', label: 'Certificate seen' },
  { method: 'supervisor_approved', label: 'Supervisor approved' },
] as const

const CONTROL_CLASS =
  'h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'
const CHOICE_CLASS = 'size-4 shrink-0 accent-primary'

type AbsenceDialogProps = {
  isOpen: boolean
  prefill?: AbsencePrefill
  onOpenChange: (isOpen: boolean) => void
  /** `recoveryId` is missing when the absence touched no appointments. */
  onReported: (recoveryId: string | undefined) => void
  onGoToRecovery: () => void
  onCloseAutoFocus: (event: Event) => void
}

export function AbsenceDialog({ isOpen, prefill, onOpenChange, onReported, onGoToRecovery, onCloseAutoFocus }: AbsenceDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg" onCloseAutoFocus={onCloseAutoFocus}>
        <AbsenceDialogBody prefill={prefill} onReported={onReported} onGoToRecovery={onGoToRecovery} />
      </DialogContent>
    </Dialog>
  )
}

function AbsenceDialogBody({ prefill, onReported, onGoToRecovery }: Pick<AbsenceDialogProps, 'prefill' | 'onReported' | 'onGoToRecovery'>) {
  const { db } = useAppState()
  // Read once on open: a successful submit creates a draft, and the closing dialog must not flip to this message.
  const [blockingDraft] = useState(() => activeDraft(db))

  if (!blockingDraft) return <AbsenceForm prefill={prefill} onReported={onReported} />
  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-lg font-bold">Report absence</DialogTitle>
        <DialogDescription>Finish or discard the current recovery first.</DialogDescription>
      </DialogHeader>
      <p className="rounded-md border bg-muted px-3 py-2">
        <span className="font-mono text-xs">{blockingDraft.id}</span> · {blockingDraft.snapshot.absentEmployeeName},{' '}
        {blockingDraft.snapshot.absenceLabel}
      </p>
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline">Close</Button>
        </DialogClose>
        <Button onClick={onGoToRecovery}>Go to Recovery</Button>
      </DialogFooter>
    </>
  )
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={htmlFor} className="font-medium">
        {label}
      </label>
      {children}
    </div>
  )
}

function AbsenceForm({ prefill, onReported }: Pick<AbsenceDialogProps, 'prefill' | 'onReported'>) {
  const { db, runCommand } = useAppState()
  const [values, setValues] = useState(() => initialAbsenceFormValues(prefill))
  const [error, setError] = useState<string>()
  const id = useId()
  const employees = useMemo(
    () => [...db.employees].sort((a, b) => employeeName(a).localeCompare(employeeName(b), 'fi')),
    [db.employees],
  )

  function update(changes: Partial<AbsenceFormValues>) {
    setValues((current) => ({ ...current, ...changes }))
    setError(undefined)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = toReportAbsenceInput(values)
    if (!parsed.ok) return setError(parsed.error)
    const result = runCommand((current, ctx) => reportAbsence(current, parsed.input, ctx))
    if (result.ok) onReported(result.recoveryId)
    else setError(result.error)
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-6">
      <DialogHeader>
        <DialogTitle className="text-lg font-bold">Report absence</DialogTitle>
        <DialogDescription>Saving opens a recovery for the appointments the absence affects.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-4">
        <Field label="Employee" htmlFor={`${id}-employee`}>
          <select
            id={`${id}-employee`}
            className={CONTROL_CLASS}
            value={values.employeeId}
            onChange={(event) => update({ employeeId: event.target.value })}
          >
            <option value="">Choose an employee</option>
            {employees.map((employee) => (
              <option key={employee.id} value={employee.id}>
                {employeeName(employee)}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start date" htmlFor={`${id}-start-date`}>
            <input
              id={`${id}-start-date`}
              type="date"
              className={CONTROL_CLASS}
              min={FIRST_SEEDED_DATE}
              max={LAST_SEEDED_DATE}
              value={values.startDate}
              onChange={(event) => update({ startDate: event.target.value })}
            />
          </Field>
          <Field label="End date" htmlFor={`${id}-end-date`}>
            <input
              id={`${id}-end-date`}
              type="date"
              className={CONTROL_CLASS}
              min={FIRST_SEEDED_DATE}
              max={LAST_SEEDED_DATE}
              value={values.endDate}
              onChange={(event) => update({ endDate: event.target.value })}
            />
          </Field>
        </div>
        <label className="flex items-center gap-2 font-medium">
          <input
            type="checkbox"
            className={CHOICE_CLASS}
            checked={values.hasSpecificHours}
            onChange={(event) => update({ hasSpecificHours: event.target.checked })}
          />
          Specific hours
        </label>
        {values.hasSpecificHours && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start time" htmlFor={`${id}-start-time`}>
              <input
                id={`${id}-start-time`}
                type="time"
                className={CONTROL_CLASS}
                value={values.startTime}
                onChange={(event) => update({ startTime: event.target.value })}
              />
            </Field>
            <Field label="End time" htmlFor={`${id}-end-time`}>
              <input
                id={`${id}-end-time`}
                type="time"
                className={CONTROL_CLASS}
                value={values.endTime}
                onChange={(event) => update({ endTime: event.target.value })}
              />
            </Field>
          </div>
        )}
        <Field label="Category" htmlFor={`${id}-category`}>
          <select
            id={`${id}-category`}
            className={CONTROL_CLASS}
            value={values.reason}
            onChange={(event) => update({ reason: event.target.value })}
          >
            {Object.entries(ABSENCE_REASON_LABEL).map(([reason, label]) => (
              <option key={reason} value={reason}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <label className="flex items-center gap-2 font-medium">
          <input
            type="checkbox"
            className={CHOICE_CLASS}
            checked={values.isChecked}
            onChange={(event) => update({ isChecked: event.target.checked })}
          />
          Absence checked
        </label>
        {values.isChecked && (
          <div className="grid gap-4 rounded-md border bg-muted/50 p-3">
            <fieldset className="grid gap-2">
              <legend className="mb-1.5 font-medium">How it was checked</legend>
              {VERIFICATION_OPTIONS.map(({ method, label }) => (
                <label key={method} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name={`${id}-method`}
                    className={CHOICE_CLASS}
                    checked={values.verificationMethod === method}
                    onChange={() => update({ verificationMethod: method })}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
            <Field label="Checked by" htmlFor={`${id}-checked-by`}>
              <input
                id={`${id}-checked-by`}
                type="text"
                className={CONTROL_CLASS}
                value={values.checkedBy}
                onChange={(event) => update({ checkedBy: event.target.value })}
              />
            </Field>
          </div>
        )}
      </div>
      <ImpactPreview values={values} />
      {error && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-destructive">
          {error}
        </p>
      )}
      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline">Cancel</Button>
        </DialogClose>
        <Button type="submit">Save absence</Button>
      </DialogFooter>
    </form>
  )
}

/** The window the form describes so far, or undefined while it is still incomplete. */
function previewWindow(values: AbsenceFormValues): AbsenceWindow | undefined {
  const { employeeId, startDate, endDate, startTime, endTime } = values
  if (employeeId === '' || !isIsoDate(startDate) || !isIsoDate(endDate) || endDate < startDate) return undefined
  if (!values.hasSpecificHours) return { employeeId, startDate, endDate }
  return {
    employeeId,
    startDate,
    endDate,
    ...(isClockTime(startTime) ? { startTime } : {}),
    ...(isClockTime(endTime) ? { endTime } : {}),
  }
}

/** Shows what saving will touch, so a wrong date or employee is caught before a recovery opens. */
function ImpactPreview({ values }: { values: AbsenceFormValues }) {
  const { db } = useAppState()
  const headingId = useId()
  const absenceWindow = previewWindow(values)
  if (!absenceWindow) return null
  const affected = appointmentsAffectedBy(db, absenceWindow)
  const heading =
    affected.length === 0
      ? 'No appointments affected'
      : `Affects ${affected.length} appointment${affected.length === 1 ? '' : 's'}`

  return (
    <section aria-labelledby={headingId} aria-live="polite" className="rounded-md border bg-muted/50 px-3 py-2 text-sm">
      <h3 id={headingId} className="font-semibold">
        {heading}
      </h3>
      {affected.length === 0 ? (
        <p className="text-muted-foreground">The absence is saved without opening a recovery.</p>
      ) : (
        <ul className="mt-1 flex flex-col gap-0.5">
          {affected.map((appointment) => {
            const { customerName, end } = appointmentContext(db, appointment)
            return (
              <li key={appointment.id} className="tabular-nums">
                {formatShortDate(appointment.date)} {appointment.start}–{end} · <CustomerName>{customerName}</CustomerName>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
