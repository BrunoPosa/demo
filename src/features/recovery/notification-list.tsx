import { useId, useState } from 'react'
import { CustomerName } from '@/components/shared/customer-name'
import { formatShortDate } from '@/domain/date-time'
import type { Notification, NotificationStatus, ScheduleChange } from '@/domain/model'
import { cn } from '@/lib/utils'

const RECIPIENT_LABEL: Record<Notification['recipientType'], string> = {
  customer: 'Customer',
  new_cleaner: 'New cleaner',
  absent_cleaner: 'Absent cleaner',
}

const CHANNEL_LABEL: Record<Notification['channel'], string> = {
  sms: 'SMS',
  email: 'Email',
}

const STATUS_PRESENTATION: Record<NotificationStatus, { label: string; className: string }> = {
  simulated_sent: { label: 'Simulated — sent', className: 'bg-secondary text-primary ring-1 ring-primary/25' },
  not_applicable: { label: 'Not applicable', className: 'bg-muted text-muted-foreground ring-1 ring-border' },
  failed: { label: 'Failed', className: 'bg-red-50 text-red-950 ring-1 ring-red-600' },
  pending: { label: 'Pending', className: 'bg-amber-50 text-amber-950 ring-1 ring-amber-600' },
}

type NotificationListProps = { changes: ScheduleChange[]; notifications: Notification[] }

export function NotificationList({ changes, notifications }: NotificationListProps) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h3 id={headingId} className="font-heading text-lg font-bold">
          Simulated notifications
        </h3>
        <p className="text-sm text-muted-foreground">
          {notifications.length} simulated notification{notifications.length === 1 ? ' was' : 's were'} recorded for
          customers and cleaners. No real email or SMS was sent.
        </p>
      </div>
      {changes.map((change) => (
        <ChangeNotifications
          key={change.id}
          change={change}
          notifications={notifications.filter((notification) => notification.scheduleChangeId === change.id)}
        />
      ))}
    </section>
  )
}

function ChangeNotifications({ change, notifications }: { change: ScheduleChange; notifications: Notification[] }) {
  const headingId = useId()
  const { customerName, date, start, end } = change.snapshot
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-1.5">
      <h4 id={headingId} className="text-sm font-semibold">
        <span className="sr-only">Notifications for</span> <CustomerName>{customerName}</CustomerName>{' '}
        <span className="font-normal text-muted-foreground tabular-nums">· {formatShortDate(date)} {start}–{end}</span>
      </h4>
      <ul className="flex flex-col divide-y rounded-md border">
        {notifications.map((notification) => (
          <NotificationRow key={notification.id} notification={notification} />
        ))}
      </ul>
    </section>
  )
}

function NotificationRow({ notification }: { notification: Notification }) {
  const [isOpen, setIsOpen] = useState(false)
  const messageId = useId()
  const recipientLabel = RECIPIENT_LABEL[notification.recipientType]
  const status = STATUS_PRESENTATION[notification.status]
  return (
    <li aria-label={`${notification.recipientName}, ${recipientLabel}`} className="flex flex-col gap-2 px-3 py-2 text-sm">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <p className="min-w-40 flex-1">
          <span className={cn('font-semibold', notification.recipientType === 'customer' && 'italic')}>{notification.recipientName}</span>{' '}
          <span className="text-muted-foreground">
            · {recipientLabel} · {CHANNEL_LABEL[notification.channel]}
          </span>
        </p>
        <span className={cn('rounded px-1.5 py-0.5 text-xs font-semibold', status.className)}>{status.label}</span>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls={messageId}
          onClick={() => setIsOpen(!isOpen)}
          className="rounded text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          Read message <span className="sr-only">to {notification.recipientName}</span>
        </button>
      </div>
      {isOpen && (
        <p id={messageId} className="rounded-md bg-muted px-3 py-2 whitespace-pre-line">
          {notification.message}
        </p>
      )}
    </li>
  )
}
