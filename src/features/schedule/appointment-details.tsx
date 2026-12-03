import type { ReactNode } from 'react'
import { CustomerName } from '@/components/shared/customer-name'
import { useAppState } from '@/app/use-app-state'
import { DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { attentionFor } from '@/domain/attention'
import { formatDuration, formatShortDate } from '@/domain/date-time'
import { nameOf } from '@/domain/lookups'
import { AREA_LABEL, SERVICE_TYPE_LABEL } from '@/domain/model'
import { petPhrase } from '@/domain/scheduling/constraints'
import { cn } from '@/lib/utils'
import { STATE_PRESENTATION } from './state-presentation'
import type { ScheduleBlock } from './week-schedule'

function Detail({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-2">
      <dt className="text-muted-foreground">{term}</dt>
      <dd>{children}</dd>
    </div>
  )
}

export function AppointmentDetails({ block }: { block: ScheduleBlock }) {
  const { db } = useAppState()
  const { appointment, state, context, originalNames } = block
  const { property } = context
  const presentation = STATE_PRESENTATION[state]
  const explanation =
    attentionFor(db, appointment)?.explanation ??
    (state === 'reassigned' ? `Originally assigned to ${originalNames.join(' and ')}.` : undefined)
  const staffNames = appointment.assignedEmployeeIds.map((id) => nameOf(db, id))
  const pets = property?.pets.map((pet) => petPhrase(property.pets, pet.type)) ?? []

  return (
    <DialogContent className="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle className="text-lg font-bold">
          <CustomerName>{context.customerName}</CustomerName>
        </DialogTitle>
        <DialogDescription>
          {formatShortDate(appointment.date)} · {appointment.start}–{context.end} ({formatDuration(appointment.durationMin)})
        </DialogDescription>
      </DialogHeader>
      <div className={cn('rounded-md border px-3 py-2', presentation.className)}>
        <p className="font-semibold">Status: {presentation.label}</p>
        {explanation && <p className="mt-1">{explanation}</p>}
      </div>
      <dl className="grid gap-2">
        <Detail term="Service">{SERVICE_TYPE_LABEL[appointment.serviceType]}</Detail>
        <Detail term="Property">{property ? `${property.label}, ${property.sizeM2} m²` : 'Deleted property'}</Detail>
        {property && (
          <Detail term="Address">
            {property.street}, {property.postalCode} {property.city} ({AREA_LABEL[property.area]})
          </Detail>
        )}
        <Detail term="Staff">
          {staffNames.length > 0 ? staffNames.join(', ') : 'Nobody assigned'}
          {appointment.requiredStaff === 2 && <span className="text-muted-foreground"> · needs 2 cleaners</span>}
        </Detail>
        <Detail term="Pets">{pets.length > 0 ? pets.join(', ') : 'None'}</Detail>
        {property?.accessNotes && <Detail term="Access">{property.accessNotes}</Detail>}
        {appointment.specialInstructions && <Detail term="Instructions">{appointment.specialInstructions}</Detail>}
      </dl>
    </DialogContent>
  )
}
