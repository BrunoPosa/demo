import { useId } from 'react'
import { useAppState } from '@/app/use-app-state'
import { formatShortDate } from '@/domain/date-time'
import type { Recovery, ScheduleChange } from '@/domain/model'
import { STATE_PRESENTATION } from '@/features/schedule/state-presentation'
import { cn } from '@/lib/utils'

function outcomeOf(change: ScheduleChange): { label: string; className: string } {
  if (change.decision === 'unresolved') return STATE_PRESENTATION.unresolved
  if (change.override) return STATE_PRESENTATION.override
  return STATE_PRESENTATION.reassigned
}

/** Reads the approved changes' snapshots, so later edits to people or places never rewrite this record. */
export function ChangeSummary({ recovery }: { recovery: Recovery }) {
  const { db } = useAppState()
  const headingId = useId()
  const changes = db.scheduleChanges.filter((change) => change.recoveryId === recovery.id)
  const notificationCount = db.notifications.filter((notification) => notification.recoveryId === recovery.id).length
  const reassignedCount = changes.filter((change) => change.decision !== 'unresolved').length

  return (
    <section aria-labelledby={headingId} className="mt-6 flex flex-col gap-4 rounded-lg border p-5">
      <div className="flex flex-col gap-1.5">
        <p className="text-sm text-muted-foreground">
          Recovery <span className="font-mono text-foreground">{recovery.id}</span> · Approved
          {recovery.approvedBy && ` by ${recovery.approvedBy}`}
        </p>
        <h2 id={headingId} className="font-heading text-2xl font-bold">
          Change summary
        </h2>
        <p>
          {recovery.snapshot.absentEmployeeName} · {recovery.snapshot.absenceLabel}. {reassignedCount} reassigned,{' '}
          {changes.length - reassignedCount} unresolved.
        </p>
      </div>
      <ul className="flex flex-col gap-2">
        {changes.map((change) => {
          const outcome = outcomeOf(change)
          const { snapshot } = change
          return (
            <li key={change.id} className={cn('flex flex-wrap items-baseline gap-x-6 gap-y-1 rounded-md px-4 py-3', outcome.className)}>
              <p className="shrink-0 font-semibold whitespace-nowrap tabular-nums">
                {formatShortDate(snapshot.date)} {snapshot.start}–{snapshot.end}
              </p>
              <p className="min-w-0 flex-1 font-semibold">{snapshot.customerName}</p>
              <p className="text-sm">
                {snapshot.originalNames.join(' and ')} →{' '}
                {change.decision === 'unresolved' ? `Unresolved: ${snapshot.unresolvedReason ?? 'no replacement'}` : snapshot.newNames.join(' and ')}
                <span className="font-semibold"> · {outcome.label}</span>
              </p>
            </li>
          )
        })}
      </ul>
      <p className="rounded-md border bg-muted px-3 py-2 text-sm">
        {notificationCount} simulated notification{notificationCount === 1 ? ' was' : 's were'} recorded for customers and
        cleaners. No real email or SMS was sent.
      </p>
    </section>
  )
}
