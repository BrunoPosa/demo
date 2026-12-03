import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useAppState } from '@/app/use-app-state'
import { EmptyRecords } from '@/components/shared/empty-records'
import { Button } from '@/components/ui/button'
import { DEMO_WEEK_START, SEEDED_WEEK_STARTS } from '@/data/seed'
import type { AttentionItem } from '@/domain/attention'
import { formatFinnishDate, startOfWeek } from '@/domain/date-time'
import { AttentionRail } from './attention-rail'
import { ScheduleLegend } from './schedule-legend'
import { WeekGrid } from './week-grid'
import { buildWeekSchedule } from './week-schedule'

type ScheduleViewProps = {
  attentionItems: AttentionItem[]
  onFindReplacement: (item: AttentionItem) => void
  onReportAbsence: (employeeId: string) => void
}

export function ScheduleView({ attentionItems, onFindReplacement, onReportAbsence }: ScheduleViewProps) {
  const { db, preferences, updatePreferences } = useAppState()
  const weekStart = SEEDED_WEEK_STARTS.find((seeded) => seeded === preferences.weekStart) ?? DEMO_WEEK_START
  const weekIndex = SEEDED_WEEK_STARTS.indexOf(weekStart)
  const schedule = useMemo(() => buildWeekSchedule(db, weekStart), [db, weekStart])
  // Until the supervisor opens or closes the rail, it opens whenever something needs attention.
  const isRailOpen = preferences.isAttentionRailOpen ?? attentionItems.length > 0
  // A fresh object per request, so showing the same item twice refocuses it.
  const [highlight, setHighlight] = useState<{ appointmentId: string }>()
  const gridRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!highlight) return
    gridRef.current?.querySelector<HTMLElement>(`[data-appointment-id="${highlight.appointmentId}"]`)?.focus()
  }, [highlight])

  function goToWeek(index: number) {
    updatePreferences({ weekStart: SEEDED_WEEK_STARTS[index] })
    setHighlight(undefined)
  }

  function showInSchedule(item: AttentionItem) {
    updatePreferences({ weekStart: startOfWeek(item.date) })
    setHighlight({ appointmentId: item.appointmentId })
  }

  const [firstDate, lastDate] = [schedule.dates[0], schedule.dates[schedule.dates.length - 1]]

  return (
    <div className="mt-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" aria-label="Previous week" disabled={weekIndex <= 0} onClick={() => goToWeek(weekIndex - 1)}>
            <ChevronLeft aria-hidden />
          </Button>
          <h2 className="min-w-48 text-center font-heading text-lg font-bold tabular-nums" aria-live="polite">
            {formatFinnishDate(firstDate)} – {formatFinnishDate(lastDate)}
          </h2>
          <Button
            variant="outline"
            size="icon"
            aria-label="Next week"
            disabled={weekIndex >= SEEDED_WEEK_STARTS.length - 1}
            onClick={() => goToWeek(weekIndex + 1)}
          >
            <ChevronRight aria-hidden />
          </Button>
        </div>
        <ScheduleLegend />
      </div>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div ref={gridRef} className="min-w-0 flex-1 overflow-x-auto">
          {db.employees.length === 0 ? (
            <EmptyRecords title="No employees to schedule" />
          ) : (
            <WeekGrid schedule={schedule} highlightedAppointmentId={highlight?.appointmentId} onReportAbsence={onReportAbsence} />
          )}
        </div>
        <AttentionRail
          items={attentionItems}
          isOpen={isRailOpen}
          onOpenChange={(isOpen) => updatePreferences({ isAttentionRailOpen: isOpen })}
          onShowInSchedule={showInSchedule}
          onFindReplacement={onFindReplacement}
        />
      </div>
    </div>
  )
}
