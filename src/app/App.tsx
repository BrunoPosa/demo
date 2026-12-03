import { useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { CircleCheck, TriangleAlert, UserX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { DemoScenario } from '@/data/seed'
import { attentionItems, type AttentionItem } from '@/domain/attention'
import { startReplacement } from '@/domain/commands/recovery'
import { AbsenceDialog } from '@/features/absence/absence-dialog'
import { DemoScenarios } from '@/features/absence/demo-scenarios'
import { HistoryView } from '@/features/history/history-view'
import { RecoveryView } from '@/features/recovery/recovery-view'
import { ATTENTION_HEADING_ID } from '@/features/schedule/attention-rail'
import { ScheduleView } from '@/features/schedule/schedule-view'
import { cn } from '@/lib/utils'
import { useAppState } from './use-app-state'

type View = 'schedule' | 'recovery' | 'history'

type AbsenceDialogState = { isOpen: boolean; prefill?: DemoScenario['absence'] }

type Notice = { tone: 'success' | 'warning'; text: string }

const NOTICE_CLASS: Record<Notice['tone'], string> = {
  success: 'border-emerald-600/40 bg-emerald-50 text-emerald-950',
  warning: 'border-amber-600 bg-amber-50 text-amber-950',
}

type ViewEntry = {
  view: View
  label: string
  heading: string
  question: string
}

const VIEWS: ReadonlyArray<ViewEntry> = [
  {
    view: 'schedule',
    label: 'Schedule',
    heading: 'Schedule',
    question: 'Who is working, where and when?',
  },
  {
    view: 'recovery',
    label: 'Recovery',
    heading: 'Recovery',
    question: "What should we do about today's absence?",
  },
  {
    view: 'history',
    label: 'History',
    heading: 'Change History',
    question: 'What happened during previous recovery operations?',
  },
]

export default function App() {
  const { db, updatePreferences, runCommand } = useAppState()
  const [activeView, setActiveView] = useState<View>('schedule')
  const { heading, question } = VIEWS.find((entry) => entry.view === activeView) ?? VIEWS[0]
  const items = useMemo(() => attentionItems(db), [db])
  const [absenceDialog, setAbsenceDialog] = useState<AbsenceDialogState>({ isOpen: false })
  const [notice, setNotice] = useState<Notice>()
  const headingRef = useRef<HTMLHeadingElement>(null)
  // Set when the absence dialog should hand focus to the new view's heading instead of the button that opened it.
  const shouldFocusHeadingOnClose = useRef(false)

  function showView(view: View) {
    setActiveView(view)
    setNotice(undefined)
  }

  function openAbsenceForm(prefill?: DemoScenario['absence']) {
    setNotice(undefined)
    setAbsenceDialog({ isOpen: true, prefill })
  }

  function goToRecovery() {
    shouldFocusHeadingOnClose.current = true
    showView('recovery')
    setAbsenceDialog({ isOpen: false })
  }

  function handleReported(recoveryId: string | undefined) {
    if (recoveryId) return goToRecovery()
    setAbsenceDialog({ isOpen: false })
    setNotice({ tone: 'success', text: 'Absence saved. No appointments were affected.' })
  }

  function focusHeading() {
    headingRef.current?.focus()
  }

  function findReplacement(item: AttentionItem) {
    const result = runCommand((current, ctx) => startReplacement(current, { appointmentId: item.appointmentId }, ctx))
    if (!result.ok) return setNotice({ tone: 'warning', text: result.error })
    // The rail button unmounts with the Schedule view, so render Recovery first and then move focus to its heading.
    flushSync(() => showView('recovery'))
    focusHeading()
  }

  function openAttention() {
    // Render the open rail synchronously so focus can move to it in the same click.
    flushSync(() => {
      showView('schedule')
      updatePreferences({ isAttentionRailOpen: true })
    })
    document.getElementById(ATTENTION_HEADING_ID)?.focus()
  }

  return (
    <div className="flex min-h-svh flex-col">
      <DemoScenarios onChoose={(scenario) => openAbsenceForm(scenario.absence)} />
      <header className="border-b bg-background">
        <div className="mx-auto flex w-full max-w-screen-2xl flex-wrap items-center gap-x-10 gap-y-3 px-4 py-3 sm:px-6">
          <p className="flex items-baseline gap-2">
            <span className="font-heading text-2xl font-extrabold tracking-tight text-primary">
              Vuoro
            </span>
            <span className="text-sm font-medium text-muted-foreground">Absence Recovery</span>
          </p>
          <nav aria-label="Main">
            <ul className="flex gap-1">
              {VIEWS.map(({ view, label }) => {
                const isActive = view === activeView
                return (
                  <li key={view}>
                    <Button
                      variant={isActive ? 'default' : 'ghost'}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => showView(view)}
                      className="px-3.5"
                    >
                      {label}
                    </Button>
                  </li>
                )
              })}
            </ul>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Button variant={items.length > 0 ? 'destructive' : 'ghost'} onClick={openAttention} className="px-3">
              {items.length > 0 ? <TriangleAlert aria-hidden /> : <CircleCheck aria-hidden className="text-emerald-600" />}
              {items.length > 0 ? `${items.length} need attention` : 'Nothing needs attention'}
            </Button>
            <Button onClick={() => openAbsenceForm()} className="px-3.5">
              <UserX aria-hidden />
              Report absence
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-screen-2xl flex-1 px-4 py-8 sm:px-6">
        <h1 ref={headingRef} tabIndex={-1} className="font-heading text-3xl font-bold tracking-tight focus:outline-none">
          {heading}
        </h1>
        <p className="mt-2 text-muted-foreground">{question}</p>
        <div role="status">
          {notice && <p className={cn('mt-4 rounded-md border px-3 py-2', NOTICE_CLASS[notice.tone])}>{notice.text}</p>}
        </div>
        {activeView === 'schedule' && <ScheduleView attentionItems={items} onFindReplacement={findReplacement} />}
        {activeView === 'recovery' && <RecoveryView onReportAbsence={() => openAbsenceForm()} onDraftClosed={focusHeading} />}
        {activeView === 'history' && <HistoryView />}
      </main>
      <AbsenceDialog
        isOpen={absenceDialog.isOpen}
        prefill={absenceDialog.prefill}
        onOpenChange={(isOpen) => setAbsenceDialog((current) => ({ ...current, isOpen }))}
        onReported={handleReported}
        onGoToRecovery={goToRecovery}
        onCloseAutoFocus={(event) => {
          if (!shouldFocusHeadingOnClose.current) return
          shouldFocusHeadingOnClose.current = false
          event.preventDefault()
          focusHeading()
        }}
      />
    </div>
  )
}
