import type { AppointmentState } from '@/domain/appointment-state'
import { CustomerName } from '@/components/shared/customer-name'
import { cn } from '@/lib/utils'
import { ABSENCE_SHADING_CLASS, STATE_PRESENTATION } from './state-presentation'

const LEGEND_STATES: AppointmentState[] = ['assigned', 'reassigned', 'unresolved', 'conflict', 'override']

function LegendEntry({ swatchClassName, label }: { swatchClassName: string; label: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span className={cn('inline-block h-3.5 w-5 rounded-sm border', swatchClassName)} aria-hidden />
      {label}
    </li>
  )
}

export function ScheduleLegend() {
  return (
    <ul aria-label="Legend" className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
      <li>
        <CustomerName className="font-semibold text-foreground">Customer</CustomerName>{' '}
        <span className="text-muted-foreground/70">vs</span> <span className="font-semibold text-foreground">Cleaner</span>
      </li>
      {LEGEND_STATES.map((state) => (
        <LegendEntry key={state} swatchClassName={STATE_PRESENTATION[state].className} label={STATE_PRESENTATION[state].label} />
      ))}
      <LegendEntry swatchClassName={cn('border-zinc-300', ABSENCE_SHADING_CLASS)} label="Absence" />
      <LegendEntry swatchClassName={STATE_PRESENTATION.proposed.className} label="Proposed (dashed, Recovery only)" />
    </ul>
  )
}
