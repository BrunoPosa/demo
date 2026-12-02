import { Building2 } from 'lucide-react'
import { SHORT_WEEKDAY, weekdayOf, type IsoDate } from '@/domain/date-time'
import { AREA_LABEL, employeeName } from '@/domain/model'
import { cn } from '@/lib/utils'
import { AppointmentBlock } from './appointment-block'
import { ABSENCE_SHADING_CLASS } from './state-presentation'
import type { ScheduleDay, WeekSchedule } from './week-schedule'

function isWeekend(date: IsoDate): boolean {
  const weekday = weekdayOf(date)
  return weekday === 'sat' || weekday === 'sun'
}

/** Finnish day-and-month style, "10.12." */
function dayMonth(date: IsoDate): string {
  const [, month, day] = date.split('-').map(Number)
  return `${day}.${month}.`
}

function DayCell({ day, highlightedAppointmentId }: { day: ScheduleDay; highlightedAppointmentId?: string }) {
  return (
    <td
      className={cn(
        'border-r border-b p-1.5 align-top',
        isWeekend(day.date) && 'bg-muted',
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

export function WeekGrid({ schedule, highlightedAppointmentId }: { schedule: WeekSchedule; highlightedAppointmentId?: string }) {
  return (
    <table className="w-full min-w-[60rem] table-fixed border-separate border-spacing-0 border-t border-l text-sm">
      <caption className="sr-only">Employee schedule by day</caption>
      <colgroup>
        <col className="w-36" />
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
                className={cn('border-r border-b px-2 py-2 text-left align-top font-medium', isWeekend(date) ? 'bg-muted text-muted-foreground' : 'bg-white')}
              >
                <span className="block">
                  {SHORT_WEEKDAY[weekdayOf(date)]} <span className="tabular-nums">{dayMonth(date)}</span>
                </span>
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
              <span className="block font-medium">{employeeName(employee)}</span>
              <span className="block text-xs text-muted-foreground">{AREA_LABEL[employee.homeArea]}</span>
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
