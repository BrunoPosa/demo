import { Building2, UserX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DEMO_NOW } from '@/data/seed'
import { formatDayMonth, weekdayOf, type IsoDate } from '@/domain/date-time'
import { AREA_LABEL, employeeName } from '@/domain/model'
import { cn } from '@/lib/utils'
import { AppointmentBlock } from './appointment-block'
import { ABSENCE_SHADING_CLASS } from './state-presentation'
import type { ScheduleDay, WeekSchedule } from './week-schedule'

const TODAY = DEMO_NOW.slice(0, 10)

function isWeekend(date: IsoDate): boolean {
  const weekday = weekdayOf(date)
  return weekday === 'sat' || weekday === 'sun'
}

function DayCell({ day, highlightedAppointmentId }: { day: ScheduleDay; highlightedAppointmentId?: string }) {
  return (
    <td
      className={cn(
        'border-r border-b p-1.5 align-top',
        isWeekend(day.date) && 'bg-muted',
        day.date === TODAY && 'bg-secondary/60',
        day.absence && ABSENCE_SHADING_CLASS,
      )}
    >
      <div className="flex flex-col gap-1">
        {day.absence && (
          <span className="self-start rounded border border-zinc-300 bg-white px-1.5 py-0.5 text-[0.7rem] font-medium text-zinc-700">
            {day.absence.label}
          </span>
        )}
        {day.officeVisits.map((visit) => (
          <span key={visit.id} className="flex items-center gap-1 text-[0.7rem] text-muted-foreground" title={visit.notes}>
            <Building2 className="size-3 shrink-0" aria-hidden />
            Office visit {visit.start}–{visit.end}
          </span>
        ))}
        {day.blocks.map((block) => (
          <AppointmentBlock
            key={block.appointment.id}
            block={block}
            isHighlighted={block.appointment.id === highlightedAppointmentId}
          />
        ))}
      </div>
    </td>
  )
}

type WeekGridProps = {
  schedule: WeekSchedule
  highlightedAppointmentId?: string
  onReportAbsence: (employeeId: string) => void
}

export function WeekGrid({ schedule, highlightedAppointmentId, onReportAbsence }: WeekGridProps) {
  return (
    <table className="w-full min-w-[60rem] table-fixed border-separate border-spacing-0 border-t border-l text-sm">
      <caption className="sr-only">Employee schedule by day</caption>
      <colgroup>
        <col className="w-44" />
        {schedule.dates.map((date) => (
          <col key={date} className={isWeekend(date) ? 'w-16' : undefined} />
        ))}
      </colgroup>
      <thead>
        <tr>
          <th scope="col" className="sticky left-0 z-10 border-r border-b bg-white px-2 py-2 text-left font-medium text-muted-foreground">
            Employee
          </th>
          {schedule.dates.map((date) => {
            const unresolvedCount = schedule.unresolvedCountByDate[date] ?? 0
            return (
              <th
                key={date}
                scope="col"
                className={cn(
                  'border-r border-b px-2 py-2 text-left align-top font-medium',
                  isWeekend(date) ? 'bg-muted text-muted-foreground' : 'bg-white',
                  date === TODAY && 'border-t-4 border-t-primary bg-secondary',
                )}
              >
                <span className="block tabular-nums">{formatDayMonth(date)}</span>
                {date === TODAY && ' '}
                {date === TODAY && (
                  <span className="mt-1 mr-1 inline-block rounded bg-primary px-1.5 py-0.5 text-[0.7rem] font-bold text-primary-foreground">Today</span>
                )}
                {unresolvedCount > 0 && ' '}
                {unresolvedCount > 0 && (
                  <span className="mt-1 inline-block rounded bg-red-600 px-1.5 py-0.5 text-[0.7rem] font-bold text-white">
                    {unresolvedCount} unresolved
                  </span>
                )}
              </th>
            )
          })}
        </tr>
      </thead>
      <tbody>
        {schedule.rows.map(({ employee, days }) => (
          <tr key={employee.id}>
            <th scope="row" className="sticky left-0 z-10 border-r border-b bg-white px-2 py-2 text-left align-top font-normal">
              <div className="flex items-start justify-between gap-1">
                <span className="min-w-0">
                  <span className="block font-medium">{employeeName(employee)}</span>
                  <span className="block text-xs text-muted-foreground">{AREA_LABEL[employee.homeArea]}</span>
                </span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Report absence for ${employeeName(employee)}`}
                  title={`Report absence for ${employeeName(employee)}`}
                  onClick={() => onReportAbsence(employee.id)}
                  className="-mt-0.5 -mr-1 shrink-0 text-muted-foreground hover:text-primary"
                >
                  <UserX aria-hidden />
                </Button>
              </div>
            </th>
            {days.map((day) => (
              <DayCell key={day.date} day={day} highlightedAppointmentId={highlightedAppointmentId} />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
