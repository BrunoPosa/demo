import { Trash2 } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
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

type ConfirmDeleteButtonProps = {
  name: string
  impact: ReactNode
  onConfirm: () => void
  /** The trigger's row is gone after a delete, so focus needs a new home once the dialog has closed. */
  onFocusAfterDelete: () => void
}

export function ConfirmDeleteButton({ name, impact, onConfirm, onFocusAfterDelete }: ConfirmDeleteButtonProps) {
  const wasConfirmed = useRef(false)
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm" aria-label={`Delete ${name}`} className="text-destructive hover:text-destructive">
          <Trash2 aria-hidden />
          Delete
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent
        onCloseAutoFocus={(event) => {
          if (!wasConfirmed.current) return
          event.preventDefault()
          onFocusAfterDelete()
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {name}?</AlertDialogTitle>
          <AlertDialogDescription>{impact}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              wasConfirmed.current = true
              onConfirm()
            }}
          >
            Delete {name}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
