import { useId, type ReactNode } from 'react'
import { DEMO_SCENARIOS, type DemoScenario } from '@/data/seed'

/** Deliberately black so presenters can tell the demo shortcut apart from the product UI. */
export function DemoScenarios({ onChoose, children }: { onChoose: (scenario: DemoScenario) => void; children?: ReactNode }) {
  const labelId = useId()
  return (
    <section aria-labelledby={labelId} className="bg-black text-white">
      <div className="mx-auto flex w-full max-w-screen-2xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-1.5 sm:px-6">
        <p id={labelId} className="text-xs font-semibold tracking-wider text-white/75 uppercase">
          Demo scenarios
        </p>
        <ul className="flex flex-wrap gap-2">
          {DEMO_SCENARIOS.map((scenario) => (
            <li key={scenario.id}>
              <button
                type="button"
                onClick={() => onChoose(scenario)}
                title={scenario.description}
                className="rounded px-2.5 py-1 text-sm font-medium ring-1 ring-white/50 transition-colors hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                {scenario.label}
              </button>
            </li>
          ))}
        </ul>
        {children && <div className="ml-auto">{children}</div>}
      </div>
    </section>
  )
}
