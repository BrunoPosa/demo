import { Fragment, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { CircleCheck, TriangleAlert, UserX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { attentionItems, type AttentionItem } from '@/domain/attention'
import { startReplacement } from '@/domain/commands/recovery'
import type { LoadNotice } from '@/data/repository'
import { startOfWeek, type IsoDate } from '@/domain/date-time'
import { AbsenceDialog } from '@/features/absence/absence-dialog'
import type { AbsencePrefill } from '@/features/absence/absence-form-values'
import { DemoScenarios } from '@/features/absence/demo-scenarios'
import { CustomersView } from '@/features/customers/customers-view'
import { EmployeesView } from '@/features/employees/employees-view'
import { HistoryView } from '@/features/history/history-view'
import { RecoveryView } from '@/features/recovery/recovery-view'
import { ATTENTION_HEADING_ID } from '@/features/schedule/attention-rail'
import { ScheduleView } from '@/features/schedule/schedule-view'
import { SettingsView } from '@/features/settings/settings-view'
import { cn } from '@/lib/utils'
import { RestoreDemoData } from './restore-demo-data'
import { useAppState } from './use-app-state'

type View = 'schedule' | 'recovery' | 'history' | 'employees' | 'customers' | 'settings'

type AbsenceDialogState = { isOpen: boolean; prefill?: AbsencePrefill }

type Notice = { tone: 'success' | 'warning'; text: string }

const NOTICE_CLASS: Record<Notice['tone'], string> = {
  success: 'border-emerald-600/40 bg-emerald-50 text-emerald-950',
  warning: 'border-amber-600 bg-amber-50 text-amber-950',
}

type ViewEntry = {
  view: View
  nav: 'main' | 'records'
  label: string
  heading: string
  question: string
}

const VIEWS: ReadonlyArray<ViewEntry> = [
  {
    view: 'schedule',
    nav: 'main',
    label: 'Schedule',
    heading: 'Schedule',
    question: 'Who is working, where and when?',
  },
  {
    view: 'recovery',
    nav: 'main',
    label: 'Recovery',
    heading: 'Recovery',
    question: "What should we do about today's absence?",
  },
  {
    view: 'history',
    nav: 'main',
    label: 'History',
    heading: 'Change History',
    question: 'What changed in earlier recoveries?',
  },
  { view: 'employees', nav: 'records', label: 'Employees', heading: 'Employees', question: 'Who is on the team?' },
  { view: 'customers', nav: 'records', label: 'Customers', heading: 'Customers', question: 'Whose homes and offices do we clean?' },
  {
    view: 'settings',
    nav: 'records',
    label: 'Settings',
    heading: 'Settings',
    question: 'Which rules and weights do recommendations use?',
  },
]

const LOAD_NOTICE_TEXT: Partial<Record<LoadNotice, string>> = {
  unreadable: 'Saved data could not be read, so the demo data was loaded instead.',
  unsupported_version: 'Saved data came from an older version of Vuoro, so the demo data was loaded instead.',
}

export default function App() {
  const { db, loadNotice, updatePreferences, runCommand } = useAppState()
  const [activeView, setActiveView] = useState<View>('schedule')
  const { heading, question } = VIEWS.find((entry) => entry.view === activeView) ?? VIEWS[0]
  const items = useMemo(() => attentionItems(db), [db])
  const [absenceDialog, setAbsenceDialog] = useState<AbsenceDialogState>({ isOpen: false })
  // Bumped on restore so every view drops local state, such as form values, copied from the replaced data.
  const [restoreCount, setRestoreCount] = useState(0)
  const [notice, setNotice] = useState<Notice | undefined>(() => {
    const text = loadNotice && LOAD_NOTICE_TEXT[loadNotice]
    return text ? { tone: 'warning', text } : undefined
  })
  const headingRef = useRef<HTMLHeadingElement>(null)
  // Set when the absence dialog should hand focus to the new view's heading instead of the button that opened it.
  const shouldFocusHeadingOnClose = useRef(false)

  function showView(view: View) {
    setActiveView(view)
    setNotice(undefined)
  }

  function openAbsenceForm(prefill?: AbsencePrefill) {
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

  function viewInSchedule(date: IsoDate) {
    flushSync(() => {
      showView('schedule')
      updatePreferences({ weekStart: startOfWeek(date) })
    })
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
      <DemoScenarios onChoose={(scenario) => openAbsenceForm(scenario.absence)}>
        <RestoreDemoData
          // Focus returns to the Restore button, which stays put; the status region announces the result.
          onRestored={() => {
            setRestoreCount((count) => count + 1)
            setNotice({ tone: 'success', text: 'Demo data restored. All changes were removed.' })
          }}
        />
      </DemoScenarios>
      <header className="border-b bg-background">
        <div className="mx-auto flex w-full max-w-screen-2xl flex-wrap items-center gap-x-10 gap-y-3 px-4 py-3 sm:px-6">
          <p className="flex items-baseline gap-2">
            <span className="font-heading text-2xl font-extrabold tracking-tight text-primary">
              Vuoro
            </span>
            <span className="text-sm font-medium text-muted-foreground">Absence Recovery</span>
          </p>
          <ViewNav label="Main" nav="main" activeView={activeView} onShow={showView} />
          <ViewNav label="Records" nav="records" activeView={activeView} onShow={showView} />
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
        <Fragment key={restoreCount}>
          {activeView === 'schedule' && (
            <ScheduleView
              attentionItems={items}
              onFindReplacement={findReplacement}
              onReportAbsence={(employeeId) => openAbsenceForm({ employeeId })}
            />
          )}
          {activeView === 'recovery' && (
            <RecoveryView onReportAbsence={() => openAbsenceForm()} onDraftClosed={focusHeading} onViewInSchedule={viewInSchedule} />
          )}
          {activeView === 'history' && <HistoryView />}
          {activeView === 'employees' && <EmployeesView onDeleted={(text) => setNotice({ tone: 'success', text })} onFocusAfterDelete={focusHeading} />}
          {activeView === 'customers' && <CustomersView onDeleted={(text) => setNotice({ tone: 'success', text })} onFocusAfterDelete={focusHeading} />}
          {activeView === 'settings' && <SettingsView />}
        </Fragment>
      </main>
      <footer className="border-t">
        <p className="mx-auto w-full max-w-screen-2xl px-4 py-3 text-sm text-muted-foreground sm:px-6">
          Fictional demo data. No real emails or text messages are sent.
        </p>
      </footer>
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

function ViewNav({
  label,
  nav,
  activeView,
  onShow,
}: {
  label: string
  nav: ViewEntry['nav']
  activeView: View
  onShow: (view: View) => void
}) {
  return (
    <nav aria-label={label}>
      <ul className="flex gap-1">
        {VIEWS.filter((entry) => entry.nav === nav).map(({ view, label: viewLabel }) => {
          const isActive = view === activeView
          return (
            <li key={view}>
              <Button
                variant={isActive ? 'default' : 'ghost'}
                size={nav === 'main' ? 'default' : 'sm'}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onShow(view)}
                className={cn('px-3.5', nav === 'records' && !isActive && 'text-muted-foreground')}
              >
                {viewLabel}
              </Button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
