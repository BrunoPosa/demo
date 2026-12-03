import { useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useAppState } from '@/app/use-app-state'
import { formatTimestamp } from '@/domain/date-time'
import type { Recovery } from '@/domain/model'
import { ChangeList } from '@/features/recovery/change-list'
import { NotificationList } from '@/features/recovery/notification-list'
import { cn } from '@/lib/utils'

type ClosedStatus = Exclude<Recovery['status'], 'draft'>

const STATUS_BADGE: Record<ClosedStatus, { label: string; className: string }> = {
  approved: { label: 'Approved', className: 'bg-primary text-primary-foreground' },
  discarded: { label: 'Discarded', className: 'bg-muted text-muted-foreground ring-1 ring-border' },
}

function closedAt(recovery: Recovery): string {
  return recovery.approvedAt ?? recovery.events.findLast((event) => event.kind === 'discarded')?.at ?? recovery.createdAt
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

export function HistoryView() {
  const { db } = useAppState()
  // IDs are sequential and the demo clock is frozen, so timestamps can tie; the ID is the reliable order.
  const recoveries = db.recoveries
    .flatMap((recovery) => (recovery.status === 'draft' ? [] : [{ recovery, status: recovery.status }]))
    .sort((a, b) => b.recovery.id.localeCompare(a.recovery.id))

  if (recoveries.length === 0) {
    return (
      <div className="mt-8 rounded-lg border border-dashed px-6 py-12 text-center">
        <h2 className="font-heading text-xl font-bold">No recoveries yet</h2>
        <p className="mt-2 text-muted-foreground">
          Approved and discarded recoveries appear here with their changes and simulated notifications.
        </p>
      </div>
    )
  }

  return (
    <ol aria-label="Recoveries" className="mt-6 flex flex-col gap-3">
      {recoveries.map(({ recovery, status }) => (
        <HistoryEntry key={recovery.id} recovery={recovery} status={status} />
      ))}
    </ol>
  )
}

function HistoryEntry({ recovery, status }: { recovery: Recovery; status: ClosedStatus }) {
  const { db } = useAppState()
  const [isExpanded, setIsExpanded] = useState(false)
  const detailsId = useId()
  const changes = db.scheduleChanges.filter((change) => change.recoveryId === recovery.id)
  const notifications = db.notifications.filter((notification) => notification.recoveryId === recovery.id)
  const unresolvedCount = changes.filter((change) => change.decision === 'unresolved').length
  const badge = STATUS_BADGE[status]

  return (
    <li className="rounded-lg border bg-white">
      <h2>
        <button
          type="button"
          aria-expanded={isExpanded}
          aria-controls={detailsId}
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex w-full items-start gap-4 rounded-lg px-5 py-4 text-left hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-mono text-sm">{recovery.id}</span>{' '}
              <span className="font-heading text-lg font-bold">
                {recovery.snapshot.absentEmployeeName}{' '}
                <span className="font-semibold text-muted-foreground">· {recovery.snapshot.absenceLabel}</span>
              </span>
            </span>{' '}
            <span className="text-sm">
              {plural(recovery.appointmentIds.length, 'affected appointment')}
              {status === 'approved' && ` · ${changes.length - unresolvedCount} reassigned · ${unresolvedCount} unresolved`}
            </span>{' '}
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <span className={cn('rounded px-1.5 py-0.5 text-xs font-semibold', badge.className)}>{badge.label}</span>{' '}
              <span>
                {formatTimestamp(closedAt(recovery))}
                {recovery.approvedBy && ` by ${recovery.approvedBy}`}
              </span>{' '}
              {recovery.parentRecoveryId && <span>· Follow-up to {recovery.parentRecoveryId}</span>}
            </span>
          </span>
          <ChevronDown className={cn('mt-1 size-5 shrink-0 transition-transform', !isExpanded && '-rotate-90')} aria-hidden />
        </button>
      </h2>
      {isExpanded && (
        <div id={detailsId} className="grid gap-6 border-t px-5 py-5 lg:grid-cols-[minmax(18rem,1fr)_2fr]">
          <section className="flex flex-col gap-2">
            <h3 className="font-heading text-lg font-bold">Timeline</h3>
            <ol aria-label="Timeline" className="flex flex-col gap-2 border-l-2 border-primary/25 pl-4 text-sm">
              {recovery.events.map((event, index) => (
                <li key={index} className="flex flex-col">
                  <time dateTime={event.at} className="text-xs text-muted-foreground tabular-nums">
                    {formatTimestamp(event.at)}
                  </time>
                  <span>{event.text}</span>
                </li>
              ))}
            </ol>
          </section>
          <div className="flex min-w-0 flex-col gap-6">
            <section className="flex flex-col gap-2">
              <h3 className="font-heading text-lg font-bold">Changes</h3>
              {changes.length > 0 ? <ChangeList changes={changes} /> : <p className="text-sm">No changes were made.</p>}
            </section>
            {changes.length > 0 && <NotificationList changes={changes} notifications={notifications} />}
          </div>
        </div>
      )}
    </li>
  )
}
