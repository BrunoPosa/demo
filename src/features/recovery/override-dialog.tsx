import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { CommandResult } from '@/domain/commands/recovery'
import type { Finding, HardRule } from '@/domain/scheduling/constraints'

type OverrideDialogProps = {
  employeeName: string
  appointmentLabel: string
  violations: Finding<HardRule>[]
  onConfirm: (reason: string) => CommandResult
  onClose: () => void
}

/** Mounted only while open, so every override starts with an empty reason and an unticked confirmation. */
export function OverrideDialog({ employeeName, appointmentLabel, violations, onConfirm, onClose }: OverrideDialogProps) {
  const [reason, setReason] = useState('')
  const [isConfirmed, setIsConfirmed] = useState(false)
  const [error, setError] = useState<string>()
  const reasonId = useId()
  const canConfirm = reason.trim() !== '' && isConfirmed

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!canConfirm) return
    const result = onConfirm(reason.trim())
    if (result.ok) onClose()
    else setError(result.error)
  }

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">Override with {employeeName}</DialogTitle>
            <DialogDescription>
              {employeeName} breaks {violations.length === 1 ? 'this rule' : 'these rules'} for {appointmentLabel}. The
              assignment is saved as a manual override and stays marked as a conflict.
            </DialogDescription>
          </DialogHeader>
          <ul className="flex list-disc flex-col gap-1 rounded-md border border-amber-600 bg-amber-50 py-2 pr-3 pl-7 text-sm text-amber-950">
            {violations.map((violation) => (
              <li key={violation.message}>{violation.message}</li>
            ))}
          </ul>
          <div className="grid gap-1.5">
            <label htmlFor={reasonId} className="font-medium">
              Reason for override
            </label>
            <textarea
              id={reasonId}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              required
              rows={3}
              className="w-full rounded-md border border-input bg-background px-2.5 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={isConfirmed}
              onChange={(event) => setIsConfirmed(event.target.checked)}
              className="mt-0.5 size-4 shrink-0 accent-primary"
            />
            I understand that this assignment breaks the rules above and I take responsibility for it.
          </label>
          {error && (
            <p role="alert" className="rounded-md border border-red-600 bg-red-50 px-3 py-2 text-sm text-red-950">
              {error}
            </p>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button type="submit" disabled={!canConfirm}>
              Confirm override
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
