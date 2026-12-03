import { ArrowLeftRight, OctagonAlert, PawPrint, ShieldAlert, TriangleAlert, Users, type LucideIcon } from 'lucide-react'
import { CustomerName } from '@/components/shared/customer-name'
import { Dialog, DialogTrigger } from '@/components/ui/dialog'
import type { AppointmentState } from '@/domain/appointment-state'
import { formatDuration } from '@/domain/date-time'
import { AREA_LABEL } from '@/domain/model'
import { cn } from '@/lib/utils'
import { AppointmentDetails } from './appointment-details'
import { STATE_PRESENTATION } from './state-presentation'
import type { ScheduleBlock } from './week-schedule'

const STATUS_ICON: Partial<Record<AppointmentState, LucideIcon>> = {
  reassigned: ArrowLeftRight,
  unresolved: OctagonAlert,
  conflict: TriangleAlert,
  override: ShieldAlert,
}

export function AppointmentBlock({ block, isHighlighted }: { block: ScheduleBlock; isHighlighted: boolean }) {
  const { appointment, state, context, originalNames } = block
  const { label, className } = STATE_PRESENTATION[state]
  const StatusIcon = STATUS_ICON[state]
  const petCount = context.property?.pets.reduce((sum, pet) => sum + pet.count, 0) ?? 0
  const showsOriginal = (state === 'reassigned' || state === 'unresolved') && originalNames.length > 0

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          data-appointment-id={appointment.id}
          aria-label={`${context.customerName}, ${appointment.start}–${context.end}, ${label}`}
          className={cn(
            'block w-full rounded-md border px-2 py-1.5 text-left text-xs leading-snug transition-shadow outline-none hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/60',
            className,
            isHighlighted && 'ring-4 ring-primary/50 ring-offset-1',
          )}
        >
          {StatusIcon && (
            <span className={cn('mb-0.5 flex items-center gap-1 text-[0.65rem] font-bold tracking-wide uppercase', state === 'unresolved' && 'text-red-700')}>
              <StatusIcon className="size-3" aria-hidden />
              {label}
            </span>
          )}
          <CustomerName className="block truncate text-[0.8rem] font-semibold">{context.customerName}</CustomerName>
          <span className="block tabular-nums">
            {appointment.start}–{context.end} · {formatDuration(appointment.durationMin)}
          </span>
          <span className="flex items-center gap-2 text-muted-foreground">
            <span className="truncate">{context.property ? AREA_LABEL[context.property.area] : 'No property'}</span>
            {petCount > 0 && (
              <span className="flex shrink-0 items-center gap-0.5" title="Pets at the property">
                <PawPrint className="size-3" aria-hidden />
                {petCount}
              </span>
            )}
            {appointment.requiredStaff === 2 && (
              <span className="flex shrink-0 items-center gap-0.5" title="Two cleaners">
                <Users className="size-3" aria-hidden />2
              </span>
            )}
          </span>
          {showsOriginal && <span className="mt-0.5 block italic">Originally {originalNames.join(' & ')}</span>}
        </button>
      </DialogTrigger>
      <AppointmentDetails block={block} />
    </Dialog>
  )
}
