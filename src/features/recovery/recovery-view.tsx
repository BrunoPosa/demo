import { useId, useRef } from 'react'
import { useAppState } from '@/app/use-app-state'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { appointmentState } from '@/domain/appointment-state'
import { activeDraft, discardRecovery } from '@/domain/commands/recovery'
import { compareDateTime, formatDayMonth, formatDuration, type IsoDate } from '@/domain/date-time'
import { appointmentContext, nameOf } from '@/domain/lookups'
import { AREA_LABEL, SERVICE_TYPE_LABEL, type Appointment, type Database, type Recovery } from '@/domain/model'
import { STATE_PRESENTATION } from '@/features/schedule/state-presentation'
import { cn } from '@/lib/utils'

type RecoveryViewProps = {
  onReportAbsence: () => void
  onDiscarded: () => void
}

export function RecoveryView({ onReportAbsence, onDiscarded }: RecoveryViewProps) {
  const { db } = useAppState()
  const draft = activeDraft(db)

  if (draft) return <DraftRecovery recovery={draft} onDiscarded={onDiscarded} />
  return (
    <div className="mt-8 rounded-lg border border-dashed px-6 py-12 text-center">
      <h2 className="font-heading text-xl font-bold">No active recovery</h2>
      <p className="mt-2 text-muted-foreground">Report an absence to see the appointments it affects.</p>
      <Button className="mt-5" onClick={onReportAbsence}>
        Report absence
      </Button>
    </div>
  )
}

/** Appointments deleted since the draft was created are left out. */
function affectedDays(db: Database, recovery: Recovery): { date: IsoDate; appointments: Appointment[] }[] {
  const days = new Map<IsoDate, Appointment[]>()
  const appointments = db.appointments
    .filter((appointment) => recovery.appointmentIds.includes(appointment.id))
    .sort((a, b) => compareDateTime(a, b) || a.id.localeCompare(b.id))
  for (const appointment of appointments) days.set(appointment.date, [...(days.get(appointment.date) ?? []), appointment])
  return [...days].map(([date, dayAppointments]) => ({ date, appointments: dayAppointments }))
}

function DraftRecovery({ recovery, onDiscarded }: { recovery: Recovery; onDiscarded: () => void }) {
  const { db, runCommand } = useAppState()
  const days = affectedDays(db, recovery)
  const appointmentCount = days.reduce((count, day) => count + day.appointments.length, 0)
  const { absentEmployeeName, absenceLabel } = recovery.snapshot
  const wasDiscarded = useRef(false)

  function discard() {
    wasDiscarded.current = runCommand((current, ctx) => discardRecovery(current, { recoveryId: recovery.id }, ctx)).ok
  }

  return (
    <div className="mt-6 flex flex-col gap-8">
      <section className="flex flex-wrap items-start justify-between gap-4 rounded-lg border p-5">
        <div className="flex flex-col gap-1.5">
          <p className="text-sm text-muted-foreground">
            Recovery <span className="font-mono text-foreground">{recovery.id}</span> · Draft
          </p>
          <h2 className="font-heading text-2xl font-bold">
            {absentEmployeeName} <span className="font-semibold text-muted-foreground">· {absenceLabel}</span>
          </h2>
          <p>
            {appointmentCount} affected appointment{appointmentCount === 1 ? '' : 's'} over {days.length} day
            {days.length === 1 ? '' : 's'}. They stay assigned to {absentEmployeeName} and show as conflicts in the schedule
            until a recovery is approved.
          </p>
        </div>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline">Discard draft</Button>
          </AlertDialogTrigger>
          <AlertDialogContent
            onCloseAutoFocus={(event) => {
              if (!wasDiscarded.current) return
              event.preventDefault()
              onDiscarded()
            }}
          >
            <AlertDialogHeader>
              <AlertDialogTitle>Discard this recovery draft?</AlertDialogTitle>
              <AlertDialogDescription>
                The absence for {absentEmployeeName} ({absenceLabel}) stays saved, and its {appointmentCount} appointment
                {appointmentCount === 1 ? '' : 's'} stay in the schedule as conflicts.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep draft</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={discard}>
                Discard draft
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </section>
      <section className="flex flex-col gap-4">
        <h3 className="font-heading text-lg font-bold">Affected appointments</h3>
        {days.map((day) => (
          <AffectedDay key={day.date} date={day.date} appointments={day.appointments} />
        ))}
      </section>
    </div>
  )
}

function AffectedDay({ date, appointments }: { date: IsoDate; appointments: Appointment[] }) {
  const { db } = useAppState()
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h4 id={headingId} className="font-semibold tabular-nums">
        {formatDayMonth(date)}
      </h4>
      <ul className="flex flex-col gap-2">
        {appointments.map((appointment) => {
          const { property, customerName, propertyLabel, end } = appointmentContext(db, appointment)
          const presentation = STATE_PRESENTATION[appointmentState(appointment, db)]
          return (
            <li
              key={appointment.id}
              className={cn('flex flex-wrap items-baseline gap-x-6 gap-y-1 rounded-md px-4 py-3', presentation.className)}
            >
              <p className="w-28 shrink-0 font-semibold tabular-nums">
                {appointment.start}–{end}
                <span className="block text-sm font-normal">{formatDuration(appointment.durationMin)}</span>
              </p>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{customerName}</p>
                <p className="text-sm">
                  {propertyLabel}
                  {property && ` · ${AREA_LABEL[property.area]}`} · {SERVICE_TYPE_LABEL[appointment.serviceType]}
                </p>
              </div>
              <p className="text-sm">
                Assigned to {appointment.assignedEmployeeIds.map((id) => nameOf(db, id)).join(' and ')}
                <span className="font-semibold"> · {presentation.label}</span>
              </p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
