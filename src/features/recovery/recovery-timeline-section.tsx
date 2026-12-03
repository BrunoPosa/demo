import { useId, useMemo, useState } from 'react'
import { CustomerName } from '@/components/shared/customer-name'
import { useAppState } from '@/app/use-app-state'
import { Button } from '@/components/ui/button'
import { formatDayMonth, fromMinutes, type IsoDate } from '@/domain/date-time'
import type { Recovery } from '@/domain/model'
import type { RecoveryPlan } from '@/domain/scheduling/planner'
import { ABSENCE_SHADING_CLASS, STATE_PRESENTATION } from '@/features/schedule/state-presentation'
import { cn } from '@/lib/utils'
import { buildRecoveryTimeline, type TimelineBlockKind } from './recovery-timeline'

const BLOCK_PRESENTATION: Record<TimelineBlockKind, { label: string; className: string }> = {
  existing: { label: 'Existing', className: 'border border-zinc-300 bg-zinc-100' },
  affected: STATE_PRESENTATION.conflict,
  proposed: { label: 'Proposed', className: cn(STATE_PRESENTATION.proposed.className, 'bg-secondary') },
  proposed_conflict: { label: 'Proposed, breaks rules', className: 'border-2 border-dashed border-amber-600 bg-amber-50 text-amber-950' },
  unresolved: STATE_PRESENTATION.unresolved,
}

const LEGEND_KINDS: TimelineBlockKind[] = ['proposed', 'proposed_conflict', 'affected', 'unresolved', 'existing']

type RecoveryTimelineSectionProps = { recovery: Recovery; plan: RecoveryPlan; dates: IsoDate[] }

export function RecoveryTimelineSection({ recovery, plan, dates }: RecoveryTimelineSectionProps) {
  const { db } = useAppState()
  const headingId = useId()
  const [selectedDate, setSelectedDate] = useState<IsoDate | undefined>(dates[0])
  const date = selectedDate && dates.includes(selectedDate) ? selectedDate : dates[0]
  const timeline = useMemo(() => (date ? buildRecoveryTimeline(db, recovery, plan, date) : undefined), [db, recovery, plan, date])
  if (!date || !timeline) return null

  const spanMin = timeline.endMin - timeline.startMin
  const percentOf = (minutes: number) => `${((minutes - timeline.startMin) / spanMin) * 100}%`
  const hours = Array.from({ length: spanMin / 60 + 1 }, (_, index) => timeline.startMin + index * 60)

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-2">
          <h3 id={headingId} className="font-heading text-lg font-bold">
            Recovery timeline
          </h3>
          <p className="font-semibold text-muted-foreground tabular-nums">{formatDayMonth(date)}</p>
        </div>
        {dates.length > 1 && (
          <div role="group" aria-label="Timeline day" className="flex gap-1">
            {dates.map((candidate) => (
              <Button
                key={candidate}
                size="sm"
                variant={candidate === date ? 'default' : 'outline'}
                aria-pressed={candidate === date}
                onClick={() => setSelectedDate(candidate)}
                className="tabular-nums"
              >
                {formatDayMonth(candidate)}
              </Button>
            ))}
          </div>
        )}
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {LEGEND_KINDS.map((kind) => (
          <span key={kind} className="flex items-center gap-1.5">
            <span className={cn('inline-block h-3 w-5 rounded-sm', BLOCK_PRESENTATION[kind].className)} aria-hidden />
            {BLOCK_PRESENTATION[kind].label}
          </span>
        ))}
      </p>
      <div className="overflow-x-auto">
        <div className="grid min-w-[44rem] grid-cols-[11rem_1fr] text-xs">
          <span aria-hidden />
          <div aria-hidden className="relative mb-1 h-4 text-muted-foreground">
            {hours.map((minutes) => (
              <span key={minutes} className="absolute border-l border-zinc-300 pl-0.5 tabular-nums last:-translate-x-full last:border-l-0 last:pr-0.5" style={{ left: percentOf(minutes) }}>
                {fromMinutes(minutes)}
              </span>
            ))}
          </div>
          {timeline.rows.map((row) => (
            <div key={row.employeeId} className="contents">
              <p className="flex flex-col justify-center border-t py-1 pr-2">
                <span className="truncate font-medium">{row.employeeName}</span>
                {row.absenceLabel && <span className="truncate text-muted-foreground">{row.absenceLabel}</span>}
              </p>
              <ul aria-label={row.employeeName} className={cn('relative h-9 border-t border-l', row.absenceLabel && ABSENCE_SHADING_CLASS)}>
                {row.blocks.map((block) => {
                  const { label, className } = BLOCK_PRESENTATION[block.kind]
                  const timeLabel = `${fromMinutes(block.startMin)}–${fromMinutes(block.endMin)}`
                  return (
                    <li
                      key={block.appointmentId}
                      aria-label={`${timeLabel}, ${block.customerName}, ${label}`}
                      title={`${timeLabel} ${block.customerName} (${label})`}
                      className={cn('absolute inset-y-1 overflow-hidden rounded px-1.5 leading-6', className)}
                      style={{ left: percentOf(block.startMin), width: `${((block.endMin - block.startMin) / spanMin) * 100}%` }}
                    >
                      {block.kind !== 'existing' && <CustomerName className="block truncate font-semibold">{block.customerName}</CustomerName>}
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
