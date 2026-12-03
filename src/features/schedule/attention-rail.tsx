import { useState } from 'react'
import { CustomerName } from '@/components/shared/customer-name'
import { ChevronDown, CircleCheck, PanelRightClose, PanelRightOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { AttentionItem, AttentionKind } from '@/domain/attention'
import { formatShortDate, type IsoDate } from '@/domain/date-time'
import { cn } from '@/lib/utils'

const KIND_LABEL: Record<AttentionKind, string> = {
  unresolved: 'Unresolved',
  absent_assignee: 'Assignee absent',
  override: 'Override',
}

const KIND_BADGE_CLASS: Record<AttentionKind, string> = {
  unresolved: 'bg-red-600 text-white',
  absent_assignee: 'bg-amber-100 text-amber-950 ring-1 ring-amber-600',
  override: 'bg-amber-50 text-amber-950 ring-1 ring-amber-600',
}

const COLLAPSED_GROUP_SIZE = 5

export const ATTENTION_HEADING_ID = 'needs-attention-heading'

type AttentionRailProps = {
  items: AttentionItem[]
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  onShowInSchedule: (item: AttentionItem) => void
  onFindReplacement: (item: AttentionItem) => void
}

function groupByDate(items: AttentionItem[]): [IsoDate, AttentionItem[]][] {
  const groups = new Map<IsoDate, AttentionItem[]>()
  for (const item of items) groups.set(item.date, [...(groups.get(item.date) ?? []), item])
  return [...groups]
}

export function AttentionRail({ items, isOpen, onOpenChange, onShowInSchedule, onFindReplacement }: AttentionRailProps) {
  // Dates the user toggled away from their default (large groups start collapsed).
  const [toggledDates, setToggledDates] = useState<ReadonlySet<IsoDate>>(new Set())
  const [expandedItemId, setExpandedItemId] = useState<string>()

  function toggleDate(date: IsoDate) {
    setToggledDates((current) => {
      const next = new Set(current)
      if (!next.delete(date)) next.add(date)
      return next
    })
  }

  if (!isOpen) {
    return (
      <div className="shrink-0 lg:sticky lg:top-4 lg:w-12">
        <Button
          variant="outline"
          aria-expanded={false}
          aria-controls="needs-attention-rail"
          onClick={() => onOpenChange(true)}
          className="h-auto w-full gap-2 py-2 lg:[writing-mode:vertical-rl]"
        >
          <PanelRightOpen aria-hidden />
          Needs attention ({items.length})
        </Button>
      </div>
    )
  }

  return (
    <aside
      id="needs-attention-rail"
      aria-labelledby={ATTENTION_HEADING_ID}
      className="flex shrink-0 flex-col rounded-lg border bg-white lg:sticky lg:top-4 lg:max-h-[calc(100svh-2rem)] lg:w-[300px] lg:overflow-y-auto"
    >
      <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
        <h2 id={ATTENTION_HEADING_ID} tabIndex={-1} className="font-heading text-base font-bold outline-none">
          Needs attention <span className="text-muted-foreground tabular-nums">({items.length})</span>
        </h2>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Hide Needs attention"
          aria-expanded
          aria-controls="needs-attention-rail"
          onClick={() => onOpenChange(false)}
        >
          <PanelRightClose aria-hidden />
        </Button>
      </div>
      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-4 py-8 text-center text-sm text-muted-foreground">
          <CircleCheck className="size-6 text-emerald-600" aria-hidden />
          <p className="font-medium text-foreground">Nothing needs attention</p>
          <p>Unresolved jobs, assignments to absent employees and overrides appear here.</p>
        </div>
      ) : (
        <div className="flex flex-col divide-y">
          {groupByDate(items).map(([date, group]) => {
            const isExpanded = (group.length <= COLLAPSED_GROUP_SIZE) !== toggledDates.has(date)
            const groupId = `attention-${date}`
            return (
              <section key={date} aria-labelledby={`${groupId}-heading`}>
                <h3 id={`${groupId}-heading`}>
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    aria-controls={groupId}
                    onClick={() => toggleDate(date)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-sm font-semibold hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    <span>
                      {formatShortDate(date)} <span className="font-normal text-muted-foreground">· {group.length}</span>
                    </span>
                    <ChevronDown className={cn('size-4 transition-transform', !isExpanded && '-rotate-90')} aria-hidden />
                  </button>
                </h3>
                {isExpanded && (
                  <ul id={groupId} className="flex flex-col gap-1 px-2 pb-2">
                    {group.map((item) => {
                      const isItemExpanded = expandedItemId === item.appointmentId
                      const detailsId = `attention-item-${item.appointmentId}`
                      return (
                        <li key={item.appointmentId} className="rounded-md border">
                          <button
                            type="button"
                            aria-expanded={isItemExpanded}
                            aria-controls={detailsId}
                            onClick={() => setExpandedItemId(isItemExpanded ? undefined : item.appointmentId)}
                            className="flex w-full flex-col items-start gap-1 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                          >
                            <span className={cn('rounded px-1.5 py-0.5 text-[0.65rem] font-bold tracking-wide uppercase', KIND_BADGE_CLASS[item.kind])}>
                              {KIND_LABEL[item.kind]}
                            </span>
                            <span className="font-medium">
                              <CustomerName>{item.customerName}</CustomerName> · {item.start}–{item.end}
                            </span>
                          </button>
                          {isItemExpanded && (
                            <div id={detailsId} className="flex flex-col gap-2 px-2 pb-2 text-sm">
                              <p>{item.explanation}</p>
                              <div className="flex flex-wrap gap-2">
                                <Button size="sm" variant="secondary" onClick={() => onShowInSchedule(item)}>
                                  Show in schedule
                                </Button>
                                {item.canFindReplacement && (
                                  <Button size="sm" onClick={() => onFindReplacement(item)}>
                                    Find replacement
                                  </Button>
                                )}
                              </div>
                            </div>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      )}
    </aside>
  )
}
