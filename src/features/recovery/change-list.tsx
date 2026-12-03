import { formatShortDate } from '@/domain/date-time'
import { CustomerName } from '@/components/shared/customer-name'
import type { ScheduleChange } from '@/domain/model'
import { STATE_PRESENTATION } from '@/features/schedule/state-presentation'
import { cn } from '@/lib/utils'

function outcomeOf(change: ScheduleChange): { label: string; className: string } {
  if (change.decision === 'unresolved') return STATE_PRESENTATION.unresolved
  if (change.override) return STATE_PRESENTATION.override
  return STATE_PRESENTATION.reassigned
}

function namesOrUnassigned(names: string[]): string {
  return names.length > 0 ? names.join(' and ') : 'Unassigned'
}

/** Reads only the changes' snapshots, so later edits to people or places never rewrite this record. */
export function ChangeList({ changes }: { changes: ScheduleChange[] }) {
  return (
    <ul aria-label="Changes" className="flex flex-col gap-2">
      {changes.map((change) => {
        const outcome = outcomeOf(change)
        const { snapshot } = change
        return (
          <li key={change.id} className={cn('flex flex-col gap-1 rounded-md px-4 py-3', outcome.className)}>
            <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
              <p className="shrink-0 font-semibold whitespace-nowrap tabular-nums">
                {formatShortDate(snapshot.date)} {snapshot.start}–{snapshot.end}
              </p>
              <CustomerName className="min-w-0 flex-1 font-semibold">{snapshot.customerName}</CustomerName>
              <p className="text-sm">
                {namesOrUnassigned(snapshot.originalNames)} →{' '}
                {change.decision === 'unresolved'
                  ? `Unresolved: ${snapshot.unresolvedReason ?? 'no replacement'}`
                  : snapshot.newNames.join(' and ')}
                <span className="font-semibold"> · {outcome.label}</span>
              </p>
            </div>
            {change.override && (
              <p className="text-sm">
                Override reason: “{change.override.reason}”
                {change.override.violations.length > 0 && `. Breaks: ${change.override.violations.join('; ')}`}
              </p>
            )}
          </li>
        )
      })}
    </ul>
  )
}
