import { CUSTOMER_SERVICE_PHONE } from '@/data/seed'
import { formatShortDate } from './date-time'
import { SERVICE_TYPE_LABEL, type Appointment, type Customer, type Database, type Notification, type ScheduleChange } from './model'
import { appointmentContext, nameOf } from './lookups'

type NotificationDraft = Omit<Notification, 'id' | 'createdAt'>

/**
 * Simulated messages for one approved change. A reassignment informs the
 * customer, the new cleaner and the absent cleaner; an unresolved job never
 * gets a new-cleaner message.
 */
export function notificationsForChange(
  db: Database,
  appointment: Appointment,
  change: ScheduleChange,
  absentEmployeeId: string,
): NotificationDraft[] {
  const { customer, customerName, property, end } = appointmentContext(db, appointment)
  const when = `${formatShortDate(appointment.date)} at ${appointment.start}`
  const absentName = nameOf(db, absentEmployeeId)
  const addedEmployeeIds = change.newEmployeeIds.filter((id) => !change.originalEmployeeIds.includes(id))
  const isUnresolved = change.decision === 'unresolved'
  const base = { recoveryId: change.recoveryId ?? '', scheduleChangeId: change.id }

  const customerMessage = isUnresolved
    ? `Hello ${customerName}, ${absentName.split(' ')[0]} cannot make your cleaning on ${when}. We will resolve this as soon as possible and customer service will be in touch if needed. Questions: ${CUSTOMER_SERVICE_PHONE}.`
    : `Hello ${customerName}, your cleaning on ${when} will be done by ${addedEmployeeIds.map((id) => nameOf(db, id)).join(' and ')} instead of ${absentName}. Questions: ${CUSTOMER_SERVICE_PHONE}.`

  const notifications: NotificationDraft[] = [customerNotification(base, customer, customerName, customerMessage)]

  for (const employeeId of addedEmployeeIds) {
    notifications.push({
      ...base,
      recipientType: 'new_cleaner',
      recipientId: employeeId,
      recipientName: nameOf(db, employeeId),
      channel: 'sms',
      message: `New assignment: ${SERVICE_TYPE_LABEL[appointment.serviceType]} for ${customerName}, ${property?.street ?? ''}, ${property?.city ?? ''}, ${formatShortDate(appointment.date)} ${appointment.start}–${end}.`,
      status: 'simulated_sent',
    })
  }

  notifications.push({
    ...base,
    recipientType: 'absent_cleaner',
    recipientId: absentEmployeeId,
    recipientName: absentName,
    channel: 'sms',
    message: isUnresolved
      ? `Your appointment with ${customerName} on ${when} has been removed from your schedule.`
      : `Your appointment with ${customerName} on ${when} has been reassigned to ${addedEmployeeIds.map((id) => nameOf(db, id)).join(' and ')}.`,
    status: 'simulated_sent',
  })
  return notifications
}

function customerNotification(
  base: Pick<Notification, 'recoveryId' | 'scheduleChangeId'>,
  customer: Customer | undefined,
  customerName: string,
  message: string,
): NotificationDraft {
  const hasContact = Boolean(customer?.phone || customer?.email)
  return {
    ...base,
    recipientType: 'customer',
    recipientId: customer?.id ?? '',
    recipientName: customerName,
    channel: customer?.phone ? 'sms' : 'email',
    message: hasContact ? message : `${message} (Not sent: no contact details on file.)`,
    status: hasContact ? 'simulated_sent' : 'failed',
  }
}
