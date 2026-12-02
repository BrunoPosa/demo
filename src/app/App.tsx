import { useMemo, useState } from 'react'
import { flushSync } from 'react-dom'
import { CircleCheck, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { attentionItems } from '@/domain/attention'
import { ATTENTION_HEADING_ID } from '@/features/schedule/attention-rail'
import { ScheduleView } from '@/features/schedule/schedule-view'
import { useAppState } from './use-app-state'

type View = 'schedule' | 'recovery' | 'history'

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
  const { db, updatePreferences } = useAppState()
  const [activeView, setActiveView] = useState<View>('schedule')
  const { heading, question } = VIEWS.find((entry) => entry.view === activeView) ?? VIEWS[0]
  const items = useMemo(() => attentionItems(db), [db])

  function openAttention() {
    // Render the open rail synchronously so focus can move to it in the same click.
    flushSync(() => {
      setActiveView('schedule')
      updatePreferences({ isAttentionRailOpen: true })
    })
    document.getElementById(ATTENTION_HEADING_ID)?.focus()
  }

  return (
    <div className="flex min-h-svh flex-col">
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
                      onClick={() => setActiveView(view)}
                      className="px-3.5"
                    >
                      {label}
                    </Button>
                  </li>
                )
              })}
            </ul>
          </nav>
          <Button
            variant={items.length > 0 ? 'destructive' : 'ghost'}
            onClick={openAttention}
            className="ml-auto px-3"
          >
            {items.length > 0 ? <TriangleAlert aria-hidden /> : <CircleCheck aria-hidden className="text-emerald-600" />}
            {items.length > 0 ? `${items.length} need attention` : 'Nothing needs attention'}
          </Button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-screen-2xl flex-1 px-4 py-8 sm:px-6">
        <h1 className="font-heading text-3xl font-bold tracking-tight">{heading}</h1>
        <p className="mt-2 text-muted-foreground">{question}</p>
        {activeView === 'schedule' && <ScheduleView attentionItems={items} />}
      </main>
    </div>
  )
}
