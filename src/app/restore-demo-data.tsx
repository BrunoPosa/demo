import { RotateCcw } from 'lucide-react'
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
import { useAppState } from './use-app-state'

export function RestoreDemoData({ onRestored }: { onRestored: () => void }) {
  const { restoreDemoData } = useAppState()
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-sm font-medium ring-1 ring-white/50 transition-colors hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <RotateCcw aria-hidden className="size-3.5" />
          Restore demo data
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Restore demo data?</AlertDialogTitle>
          <AlertDialogDescription>
            All current changes will be lost: absences, recoveries, Change History, deletions and settings go back to
            the fictional seed.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep my changes</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              restoreDemoData()
              onRestored()
            }}
          >
            Restore demo data
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
