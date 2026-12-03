import { useId } from 'react'
import { useAppState } from '@/app/use-app-state'
import type { Recovery } from '@/domain/model'
import { ChangeList } from './change-list'
import { NotificationList } from './notification-list'

export function ChangeSummary({ recovery }: { recovery: Recovery }) {
  const { db } = useAppState()
  const headingId = useId()
  const changes = db.scheduleChanges.filter((change) => change.recoveryId === recovery.id)
  const notifications = db.notifications.filter((notification) => notification.recoveryId === recovery.id)
  const reassignedCount = changes.filter((change) => change.decision !== 'unresolved').length

  return (
    <section aria-labelledby={headingId} className="mt-6 flex flex-col gap-4 rounded-lg border p-5">
      <div className="flex flex-col gap-1.5">
        <p className="text-sm text-muted-foreground">
          Recovery <span className="font-mono text-foreground">{recovery.id}</span> · Approved
          {recovery.approvedBy && ` by ${recovery.approvedBy}`}
          {recovery.parentRecoveryId && ` · Follow-up to ${recovery.parentRecoveryId}`}
        </p>
        <h2 id={headingId} className="font-heading text-2xl font-bold">
          Change summary
        </h2>
        <p>
          {recovery.snapshot.absentEmployeeName} · {recovery.snapshot.absenceLabel}. {reassignedCount} reassigned,{' '}
          {changes.length - reassignedCount} unresolved.
        </p>
      </div>
      <ChangeList changes={changes} />
      <NotificationList changes={changes} notifications={notifications} />
    </section>
  )
}
