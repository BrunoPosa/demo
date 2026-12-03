import { useId, useMemo, useRef, type RefObject } from 'react'
import { ArrowDown } from 'lucide-react'
import { useAppState } from '@/app/use-app-state'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { appointmentState } from '@/domain/appointment-state'
import { activeDraft, discardRecovery, planForRecovery } from '@/domain/commands/recovery'
import { compareDateTime, formatDayMonth, type IsoDate } from '@/domain/date-time'
import type { Appointment, Database, Recovery } from '@/domain/model'
import type { RecoveryPlan } from '@/domain/scheduling/planner'
import { cn, plural } from '@/lib/utils'
import { AppointmentDecision } from './appointment-decision'
import { ApprovalReview } from './approval-review'
import { ChangeSummary } from './change-summary'
import { RecoveryTimelineSection } from './recovery-timeline-section'

type RecoveryViewProps = {
  onReportAbsence: () => void
  /** Called once a discarded or approved draft has left the screen, to move focus somewhere stable. */
  onDraftClosed: () => void
  onViewInSchedule: (date: IsoDate) => void
}

export function RecoveryView({ onReportAbsence, onDraftClosed, onViewInSchedule }: RecoveryViewProps) {
  const { db } = useAppState()
  const draft = activeDraft(db)
  const latestApproved = db.recoveries.findLast((recovery) => recovery.status === 'approved')

  if (draft) return <DraftRecovery recovery={draft} onDraftClosed={onDraftClosed} />
  if (latestApproved) return <ChangeSummary recovery={latestApproved} onViewInSchedule={onViewInSchedule} />
  return (
    <div className="mt-8 rounded-lg border border-dashed px-6 py-12 text-center">
      <h2 className="font-heading text-xl font-bold">No active recovery</h2>
      <p className="mt-2 text-muted-foreground">Report an absence to see the appointments it affects.</p>
      <Button className="mt-5" onClick={onReportAbsence}>
        Report absence
      </Button>
    </div>
  )
}

/** Appointments deleted since the draft was created are left out. */
function affectedDays(db: Database, recovery: Recovery): { date: IsoDate; appointments: Appointment[] }[] {
  const days = new Map<IsoDate, Appointment[]>()
  const appointments = db.appointments
    .filter((appointment) => recovery.appointmentIds.includes(appointment.id))
    .sort((a, b) => compareDateTime(a, b) || a.id.localeCompare(b.id))
  for (const appointment of appointments) days.set(appointment.date, [...(days.get(appointment.date) ?? []), appointment])
  return [...days].map(([date, dayAppointments]) => ({ date, appointments: dayAppointments }))
}

function DraftRecovery({ recovery, onDraftClosed }: { recovery: Recovery; onDraftClosed: () => void }) {
  const { db, runCommand } = useAppState()
  const days = affectedDays(db, recovery)
  const plan = useMemo(() => planForRecovery(db, recovery), [db, recovery])
  const appointmentCount = days.reduce((count, day) => count + day.appointments.length, 0)
  const { absentEmployeeName, absenceLabel } = recovery.snapshot
  const isEveryAppointmentUnresolved = days.every((day) => day.appointments.every((appointment) => appointmentState(appointment, db) === 'unresolved'))
  const wasDiscarded = useRef(false)
  const reviewHeadingRef = useRef<HTMLHeadingElement>(null)

  function discard() {
    wasDiscarded.current = runCommand((current, ctx) => discardRecovery(current, { recoveryId: recovery.id }, ctx)).ok
  }

  return (
    <div className="mt-6 flex flex-col gap-8">
      <section className="flex flex-wrap items-start justify-between gap-4 rounded-lg border p-5">
        <div className="flex flex-col gap-1.5">
          <p className="text-sm text-muted-foreground">
            Recovery <span className="font-mono text-foreground">{recovery.id}</span> · Draft
            {recovery.parentRecoveryId && (
              <>
                {' '}
                · Follow-up to <span className="font-mono text-foreground">{recovery.parentRecoveryId}</span>
              </>
            )}
          </p>
          <h2 className="font-heading text-2xl font-bold">
            {absentEmployeeName} <span className="font-semibold text-muted-foreground">· {absenceLabel}</span>
          </h2>
          <p>
            {appointmentCount} affected appointment{appointmentCount === 1 ? '' : 's'} over {days.length} day
            {days.length === 1 ? '' : 's'}.{' '}
            {isEveryAppointmentUnresolved
              ? 'They stay unresolved in the schedule until a recovery is approved.'
              : `They stay assigned to ${absentEmployeeName} and show as conflicts in the schedule until a recovery is approved.`}
          </p>
        </div>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline">Discard draft</Button>
          </AlertDialogTrigger>
          <AlertDialogContent
            onCloseAutoFocus={(event) => {
              if (!wasDiscarded.current) return
              event.preventDefault()
              onDraftClosed()
            }}
          >
            <AlertDialogHeader>
              <AlertDialogTitle>Discard this recovery draft?</AlertDialogTitle>
              <AlertDialogDescription>
                The absence for {absentEmployeeName} ({absenceLabel}) stays saved, and its {appointmentCount} appointment
                {appointmentCount === 1 ? '' : 's'}{' '}
                {isEveryAppointmentUnresolved
                  ? `${appointmentCount === 1 ? 'stays' : 'stay'} unresolved in the schedule.`
                  : 'stay in the schedule as conflicts.'}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep draft</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={discard}>
                Discard draft
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </section>
      {plan ? (
        <>
          <RecoveryTimelineSection recovery={recovery} plan={plan} dates={days.map((day) => day.date)} />
          <section className="flex flex-col gap-4">
            <h3 className="font-heading text-lg font-bold">Affected appointments</h3>
            {days.map((day) => (
              <AffectedDay key={day.date} recoveryId={recovery.id} date={day.date} appointments={day.appointments} plan={plan} />
            ))}
          </section>
          <PlanStatusBar plan={plan} reviewHeadingRef={reviewHeadingRef} />
          <ApprovalReview recovery={recovery} plan={plan} headingRef={reviewHeadingRef} onApproved={onDraftClosed} />
        </>
      ) : (
        <p role="alert" className="rounded-md border border-red-600 bg-red-50 px-4 py-3 text-red-950">
          The absence for this recovery no longer exists. Discard the draft and report the absence again.
        </p>
      )}
    </div>
  )
}

/**
 * Sticks to the bottom of the screen while the supervisor works through long candidate
 * lists, then docks above the review once they reach it, so the plan's state and the
 * way to approve are never out of sight.
 */
function PlanStatusBar({ plan, reviewHeadingRef }: { plan: RecoveryPlan; reviewHeadingRef: RefObject<HTMLHeadingElement | null> }) {
  const unfitCount = plan.items.filter((item) => item.kind === 'assigned' && item.violations.length > 0).length
  const unresolvedCount = plan.items.filter((item) => item.kind === 'unresolved').length
  const reassignedCount = plan.items.length - unresolvedCount

  return (
    <div
      role="region"
      aria-label="Plan status"
      className="sticky bottom-3 z-20 -mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-white/95 px-4 py-2.5 shadow-lg backdrop-blur"
    >
      <p className="text-sm">
        <span className="font-semibold">{plural(plan.items.length, 'change')}:</span> {reassignedCount} reassigned,{' '}
        <span className={cn(unresolvedCount > 0 && 'font-semibold text-red-700')}>{unresolvedCount} unresolved</span>
        {unfitCount > 0 && (
          <span className="ml-2 rounded bg-red-600 px-1.5 py-0.5 text-xs font-bold text-white">
            {unfitCount === 1 ? '1 choice no longer fits the plan' : `${unfitCount} choices no longer fit the plan`}
          </span>
        )}
      </p>
      <Button size="sm" onClick={() => reviewHeadingRef.current?.focus()}>
        Go to review
        <ArrowDown aria-hidden />
      </Button>
    </div>
  )
}

type AffectedDayProps = { recoveryId: string; date: IsoDate; appointments: Appointment[]; plan: RecoveryPlan }

function AffectedDay({ recoveryId, date, appointments, plan }: AffectedDayProps) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h4 id={headingId} className="font-semibold tabular-nums">
        {formatDayMonth(date)}
      </h4>
      <ul className="flex flex-col gap-4">
        {appointments.map((appointment) => {
          const item = plan.items.find((candidate) => candidate.appointmentId === appointment.id)
          const candidates = plan.candidates.find((entry) => entry.appointmentId === appointment.id)
          if (!item || !candidates) return null
          return (
            <AppointmentDecision
              key={appointment.id}
              recoveryId={recoveryId}
              appointment={appointment}
              item={item}
              candidates={candidates}
            />
          )
        })}
      </ul>
    </section>
  )
}
