import { useId, type ReactNode } from 'react'
import { Building2, PawPrint, Users, type LucideIcon } from 'lucide-react'
import { CustomerName } from '@/components/shared/customer-name'
import type { AppointmentState } from '@/domain/appointment-state'
import { cn } from '@/lib/utils'
import { ABSENCE_SHADING_CLASS, STATE_ICON, STATE_PRESENTATION } from './state-presentation'

/** Same states, same order as the Needs attention rail. */
const ATTENTION_STATES: AppointmentState[] = ['unresolved', 'conflict', 'override']
const SETTLED_STATES: AppointmentState[] = ['assigned', 'reassigned']

function Swatch({ className, children }: { className: string; children?: ReactNode }) {
  return (
    <span aria-hidden className={cn('inline-flex h-4 w-6 shrink-0 items-center justify-center rounded-sm border', className)}>
      {children}
    </span>
  )
}

function StateEntry({ state }: { state: AppointmentState }) {
  const { label, className } = STATE_PRESENTATION[state]
  const Icon = STATE_ICON[state]
  return (
    <li className="flex items-center gap-1.5">
      <Swatch className={className}>{Icon && <Icon className="size-2.5" />}</Swatch>
      {label}
    </li>
  )
}

function IconEntry({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <li className="flex items-center gap-1">
      <Icon className="size-3" aria-hidden />
      {label}
    </li>
  )
}

function LegendGroup({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId()
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <span id={titleId} className="font-semibold tracking-wide text-foreground/80 uppercase">
        {title}
      </span>
      <ul aria-labelledby={titleId} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {children}
      </ul>
    </div>
  )
}

/** Explains only what the week grid draws; Recovery has its own legend for proposals. */
export function ScheduleLegend() {
  return (
    <div
      role="group"
      aria-label="Schedule legend"
      className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground [&>*+*]:border-l [&>*+*]:pl-5"
    >
      <LegendGroup title="Needs attention">
        {ATTENTION_STATES.map((state) => (
          <StateEntry key={state} state={state} />
        ))}
      </LegendGroup>
      <LegendGroup title="Settled">
        {SETTLED_STATES.map((state) => (
          <StateEntry key={state} state={state} />
        ))}
      </LegendGroup>
      <LegendGroup title="Also shown">
        <li className="flex items-center gap-1.5">
          <Swatch className={cn('border-zinc-300', ABSENCE_SHADING_CLASS)} />
          Absence
        </li>
        <IconEntry icon={PawPrint} label="Pets" />
        <IconEntry icon={Users} label="Two cleaners" />
        <IconEntry icon={Building2} label="Office visit" />
        <li>
          <CustomerName className="font-semibold text-foreground">Customer</CustomerName>{' '}
          <span className="text-muted-foreground/70">vs</span> <span className="font-semibold text-foreground">Cleaner</span>
        </li>
      </LegendGroup>
    </div>
  )
}
