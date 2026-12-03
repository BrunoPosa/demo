import { useId, useRef, useState, type RefObject } from 'react'
import { CustomerName } from '@/components/shared/customer-name'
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
import { approveRecovery } from '@/domain/commands/recovery'
import { formatShortDate } from '@/domain/date-time'
import { appointmentContext, nameOf } from '@/domain/lookups'
import type { Database, Recovery } from '@/domain/model'
import type { PlanItem, RecoveryPlan } from '@/domain/scheduling/planner'
import { formatPoints } from './score-format'
import { plural } from '@/lib/utils'

type ApprovalReviewProps = {
  recovery: Recovery
  plan: RecoveryPlan
  headingRef: RefObject<HTMLHeadingElement | null>
  onApproved: () => void
}

function proposedNames(db: Database, plan: RecoveryPlan, item: PlanItem): string {
  if (item.kind === 'unresolved') return 'Unresolved'
  return (plan.overlay.get(item.appointmentId) ?? [item.employeeId]).map((id) => nameOf(db, id)).join(' and ')
}

function reviewReason(item: PlanItem): string {
  switch (item.kind) {
    case 'unresolved':
      return item.reason
    case 'override':
      return `Manual override: “${item.reason}”. Breaks: ${item.violations.map((violation) => violation.message).join('; ')}`
    case 'assigned': {
      if (item.violations.length > 0) return `Conflict: ${item.violations.map((violation) => violation.message).join('; ')}`
      const source = item.decision === 'recommended' ? 'Recommended' : 'Your choice'
      if (!item.score) return source
      const strongest = [...item.score.factors]
        .sort((a, b) => b.points - a.points)
        .slice(0, 2)
        .map((factor) => factor.explanation)
      return `${source} (${formatPoints(item.score.total)} / 100): ${strongest.join('; ')}`
    }
  }
}

export function ApprovalReview({ recovery, plan, headingRef, onApproved }: ApprovalReviewProps) {
  const { db, runCommand } = useAppState()
  const [error, setError] = useState<string>()
  const wasApproved = useRef(false)
  const headingId = useId()
  const blockerNoteId = useId()

  const changeCount = plan.items.length
  const unfitChoices = plan.items.filter((item) => item.kind === 'assigned' && item.violations.length > 0)
  const overrides = plan.items.filter((item) => item.kind === 'override')
  const unresolvedCount = plan.items.filter((item) => item.kind === 'unresolved').length
  const approveLabel = `Approve ${plural(changeCount, 'change')}`

  function approve() {
    const result = runCommand((current, ctx) => approveRecovery(current, { recoveryId: recovery.id }, ctx))
    wasApproved.current = result.ok
    setError(result.ok ? undefined : result.error)
  }

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4 rounded-lg border p-5">
      <h3 id={headingId} ref={headingRef} tabIndex={-1} className="font-heading text-lg font-bold outline-none">
        Review and approve
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
          <caption className="sr-only">Original and proposed assignments</caption>
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="py-1 pr-3 font-medium">Appointment</th>
              <th scope="col" className="py-1 pr-3 font-medium">Original</th>
              <th scope="col" className="py-1 pr-3 font-medium">Proposed</th>
              <th scope="col" className="py-1 font-medium">Why</th>
            </tr>
          </thead>
          <tbody>
            {plan.items.map((item) => {
              const appointment = db.appointments.find((candidate) => candidate.id === item.appointmentId)
              if (!appointment) return null
              const { customerName, end } = appointmentContext(db, appointment)
              return (
                <tr key={item.appointmentId} className="border-t align-top">
                  <th scope="row" className="py-2 pr-3 font-semibold">
                    <CustomerName>{customerName}</CustomerName>
                    <span className="block font-normal tabular-nums text-muted-foreground">
                      {formatShortDate(appointment.date)} {appointment.start}–{end}
                    </span>
                  </th>
                  <td className="py-2 pr-3">{appointment.assignedEmployeeIds.map((id) => nameOf(db, id)).join(' and ') || 'Unassigned'}</td>
                  <td className={item.kind === 'unresolved' ? 'py-2 pr-3 font-semibold text-red-700' : 'py-2 pr-3 font-semibold'}>
                    {proposedNames(db, plan, item)}
                  </td>
                  <td className="py-2">{reviewReason(item)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="font-medium">
        {plural(changeCount, 'change')}: {changeCount - unresolvedCount} reassigned, {unresolvedCount} unresolved
        {overrides.length > 0 && `, including ${plural(overrides.length, 'manual override')}`}.
      </p>
      {overrides.length > 0 && (
        <p className="rounded-md border border-amber-600 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          Approved overrides keep their broken rules on record and stay marked as conflicts in the schedule.
        </p>
      )}
      {unfitChoices.length > 0 && (
        <p id={blockerNoteId} className="rounded-md border border-red-600 bg-red-50 px-3 py-2 text-sm text-red-950">
          {unfitChoices.length === 1 ? '1 choice no longer fits the plan' : `${unfitChoices.length} choices no longer fit the plan`}.
          Choose another cleaner, accept the recommendation or leave the appointment unresolved before approving.
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-md border border-red-600 bg-red-50 px-3 py-2 text-sm text-red-950">
          {error}
        </p>
      )}
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            size="lg"
            className="self-start px-5"
            disabled={unfitChoices.length > 0}
            aria-describedby={unfitChoices.length > 0 ? blockerNoteId : undefined}
          >
            {approveLabel}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            if (!wasApproved.current) return
            event.preventDefault()
            onApproved()
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{approveLabel}?</AlertDialogTitle>
            <AlertDialogDescription>
              {changeCount - unresolvedCount} appointment{changeCount - unresolvedCount === 1 ? '' : 's'} will be reassigned and{' '}
              {unresolvedCount} will stay unresolved. Simulated notifications are recorded for the customers and cleaners. No
              real email or SMS is sent.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep reviewing</AlertDialogCancel>
            <AlertDialogAction onClick={approve}>{approveLabel}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
