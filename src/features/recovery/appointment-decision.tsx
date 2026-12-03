import { useId, useState } from 'react'
import { CustomerName } from '@/components/shared/customer-name'
import { TriangleAlert } from 'lucide-react'
import { useAppState } from '@/app/use-app-state'
import { Button } from '@/components/ui/button'
import { appointmentState } from '@/domain/appointment-state'
import { updateDraft, type CommandResult } from '@/domain/commands/recovery'
import { formatDuration, formatShortDate } from '@/domain/date-time'
import { appointmentContext, nameOf } from '@/domain/lookups'
import { AREA_LABEL, SERVICE_TYPE_LABEL, type Appointment, type RecoveryDecision } from '@/domain/model'
import { TOP_CANDIDATE_COUNT, type AppointmentCandidates, type InfeasibleCandidate, type PlanItem } from '@/domain/scheduling/planner'
import { STATE_PRESENTATION } from '@/features/schedule/state-presentation'
import { cn } from '@/lib/utils'
import { OverrideDialog } from './override-dialog'
import { formatPoints } from './score-format'

type AppointmentDecisionProps = {
  recoveryId: string
  appointment: Appointment
  item: PlanItem
  candidates: AppointmentCandidates
}

function isSupervisorChoice(item: PlanItem): boolean {
  if (item.kind === 'assigned') return item.decision === 'substituted'
  if (item.kind === 'unresolved') return item.isSupervisorChoice
  return true
}

function plannedEmployeeId(item: PlanItem): string | undefined {
  return item.kind === 'unresolved' ? undefined : item.employeeId
}

export function AppointmentDecision({ recoveryId, appointment, item, candidates }: AppointmentDecisionProps) {
  const { db, runCommand } = useAppState()
  const [error, setError] = useState<string>()
  const [overrideCandidate, setOverrideCandidate] = useState<InfeasibleCandidate>()
  const headingId = useId()
  const { property, customerName, propertyLabel, end } = appointmentContext(db, appointment)
  const presentation = STATE_PRESENTATION[appointmentState(appointment, db)]
  const topCandidates = candidates.ranked.slice(0, TOP_CANDIDATE_COUNT)
  const appointmentLabel = `${customerName}, ${formatShortDate(appointment.date)} ${appointment.start}–${end}`

  function decide(decision: RecoveryDecision | null): CommandResult {
    return runCommand((current, ctx) => updateDraft(current, { recoveryId, appointmentId: appointment.id, decision }, ctx))
  }

  function decideFromCard(decision: RecoveryDecision | null) {
    const result = decide(decision)
    setError(result.ok ? undefined : result.error)
  }

  return (
    <li aria-labelledby={headingId} className="overflow-hidden rounded-lg border bg-white shadow-xs">
      <div className={cn('flex flex-wrap items-baseline gap-x-6 gap-y-1 border-0 px-4 py-3', presentation.className)}>
        <p className="w-28 shrink-0 font-semibold tabular-nums">
          {appointment.start}–{end}
          <span className="block text-sm font-normal">{formatDuration(appointment.durationMin)}</span>
        </p>
        <div className="min-w-0 flex-1">
          <h5 id={headingId} className="font-semibold">
            <CustomerName>{customerName}</CustomerName>
          </h5>
          <p className="text-sm">
            {propertyLabel}
            {property && ` · ${AREA_LABEL[property.area]}`} · {SERVICE_TYPE_LABEL[appointment.serviceType]}
          </p>
        </div>
        <p className="text-sm">
          {appointment.assignedEmployeeIds.length > 0
            ? `Assigned to ${appointment.assignedEmployeeIds.map((id) => nameOf(db, id)).join(' and ')}`
            : 'Unassigned'}
          <span className="font-semibold"> · {presentation.label}</span>
        </p>
      </div>
      <div className="grid gap-5 p-4 lg:grid-cols-[minmax(16rem,1fr)_2fr]">
        <div className="flex flex-col gap-3">
          <PlanOutcome item={item} />
          <div className="flex flex-wrap gap-2">
            {isSupervisorChoice(item) && (
              <Button variant="outline" size="sm" onClick={() => decideFromCard(null)}>
                Accept recommendation
              </Button>
            )}
            {item.kind !== 'unresolved' && (
              <Button variant="outline" size="sm" onClick={() => decideFromCard({ kind: 'unresolved' })}>
                Leave unresolved
              </Button>
            )}
          </div>
          {error && (
            <p role="alert" className="rounded-md border border-red-600 bg-red-50 px-3 py-2 text-sm text-red-950">
              {error}
            </p>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          {topCandidates.length > 0 ? (
            <CandidateTable
              customerName={customerName}
              item={item}
              candidates={topCandidates}
              onChoose={(employeeId) => decideFromCard({ kind: 'employee', employeeId })}
            />
          ) : (
            <p className="text-sm font-medium">No cleaner can take this job without breaking a rule.</p>
          )}
          {candidates.infeasible.length > 0 && (
            <InfeasibleCandidates
              customerName={customerName}
              item={item}
              infeasible={candidates.infeasible}
              onOverride={setOverrideCandidate}
            />
          )}
        </div>
      </div>
      {overrideCandidate && (
        <OverrideDialog
          employeeName={nameOf(db, overrideCandidate.employeeId)}
          appointmentLabel={appointmentLabel}
          violations={overrideCandidate.violations}
          onConfirm={(reason) => decide({ kind: 'override', employeeId: overrideCandidate.employeeId, reason })}
          onClose={() => setOverrideCandidate(undefined)}
        />
      )}
    </li>
  )
}

function PlanOutcome({ item }: { item: PlanItem }) {
  const { db } = useAppState()
  const headingId = useId()
  const outcome = describeOutcome(item, (employeeId) => nameOf(db, employeeId))
  return (
    <div role="group" aria-labelledby={headingId} className={cn('flex flex-col gap-1.5 rounded-md border px-3 py-2.5 text-sm', outcome.className)}>
      <p id={headingId} className="text-xs font-bold tracking-wide uppercase">
        Plan outcome
      </p>
      <p className="flex flex-wrap items-center gap-2 text-base font-semibold">
        {outcome.title}
        {outcome.badge && <span className="rounded bg-primary px-1.5 py-0.5 text-xs font-semibold text-primary-foreground">{outcome.badge}</span>}
      </p>
      {outcome.details.map((detail) => (
        <p key={detail}>{detail}</p>
      ))}
      {outcome.findings.map((finding) => (
        <p key={finding} className="flex items-start gap-1.5">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {finding}
        </p>
      ))}
    </div>
  )
}

type OutcomeDescription = { title: string; badge?: string; details: string[]; findings: string[]; className: string }

function describeOutcome(item: PlanItem, nameFor: (employeeId: string) => string): OutcomeDescription {
  switch (item.kind) {
    case 'unresolved':
      return { title: 'Unresolved', details: [item.reason], findings: [], className: STATE_PRESENTATION.unresolved.className }
    case 'override':
      return {
        title: `Manual override: ${nameFor(item.employeeId)}`,
        details: [`Reason: “${item.reason}”`],
        findings: item.violations.map((violation) => violation.message),
        className: STATE_PRESENTATION.override.className,
      }
    case 'assigned':
      if (item.violations.length > 0) {
        return {
          title: `Conflict: ${nameFor(item.employeeId)} no longer fits the plan`,
          details: ['Choose another cleaner, accept the recommendation or leave this appointment unresolved.'],
          findings: item.violations.map((violation) => violation.message),
          className: STATE_PRESENTATION.conflict.className,
        }
      }
      return {
        title: `Proposed: ${nameFor(item.employeeId)}`,
        badge: item.decision === 'recommended' ? 'Recommended' : 'Your choice',
        details: item.score ? [`Score ${formatPoints(item.score.total)} / 100`] : [],
        findings: item.warnings.map((warning) => warning.message),
        className: STATE_PRESENTATION.proposed.className,
      }
  }
}

type CandidateTableProps = {
  customerName: string
  item: PlanItem
  candidates: AppointmentCandidates['ranked']
  onChoose: (employeeId: string) => void
}

function CandidateTable({ customerName, item, candidates, onChoose }: CandidateTableProps) {
  const { db } = useAppState()
  return (
    <table className="w-full border-collapse text-left text-sm">
      <caption className="pb-1.5 text-left font-semibold">
        Top candidates{' '}<span className="sr-only">for {customerName}</span>
      </caption>
      <thead className="text-xs text-muted-foreground">
        <tr>
          <th scope="col" className="py-1 pr-3 font-medium">Cleaner</th>
          <th scope="col" className="py-1 pr-3 font-medium">Score</th>
          <th scope="col" className="py-1 pr-3 font-medium">Why</th>
          <th scope="col" className="py-1 font-medium">
            <span className="sr-only">Action</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {candidates.map((candidate) => {
          const name = nameOf(db, candidate.employeeId)
          return (
            <tr key={candidate.employeeId} className="border-t align-top">
              <th scope="row" className="py-2 pr-3 font-semibold">
                {name}
              </th>
              <td className="py-2 pr-3 font-semibold tabular-nums">{formatPoints(candidate.score.total)}</td>
              <td className="py-2 pr-3">
                <dl className="grid grid-cols-[auto_auto_1fr] gap-x-3 gap-y-0.5 text-xs">
                  {candidate.score.factors.map((factor) => (
                    <div key={factor.key} className="contents">
                      <dt className="text-muted-foreground">{factor.label}</dt>
                      <dd className="text-right tabular-nums">{formatPoints(factor.points)}</dd>
                      <dd>{factor.explanation}</dd>
                    </div>
                  ))}
                </dl>
                {candidate.warnings.map((warning) => (
                  <p key={warning.rule} className="mt-1 flex items-start gap-1 text-xs text-amber-800">
                    <TriangleAlert className="mt-px size-3 shrink-0" aria-hidden />
                    {warning.message}
                  </p>
                ))}
              </td>
              <td className="py-2 text-right">
                {plannedEmployeeId(item) === candidate.employeeId ? (
                  <span className="text-xs font-semibold text-primary">In plan</span>
                ) : (
                  <Button size="sm" onClick={() => onChoose(candidate.employeeId)}>
                    Choose{' '}<span className="sr-only">{name}</span>
                  </Button>
                )}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

type InfeasibleCandidatesProps = {
  customerName: string
  item: PlanItem
  infeasible: InfeasibleCandidate[]
  onOverride: (candidate: InfeasibleCandidate) => void
}

function InfeasibleCandidates({ customerName, item, infeasible, onOverride }: InfeasibleCandidatesProps) {
  const { db } = useAppState()
  return (
    <details className="group rounded-md border bg-muted/40 px-3 py-2 text-sm">
      <summary className="cursor-pointer font-semibold">
        {infeasible.length} cleaner{infeasible.length === 1 ? '' : 's'} cannot take this job
      </summary>
      <table className="mt-2 w-full border-collapse text-left">
        <caption className="sr-only">Cannot take this job: {customerName}</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">Cleaner</th>
            <th scope="col">Rules broken</th>
            <th scope="col">Action</th>
          </tr>
        </thead>
        <tbody>
          {infeasible.map((candidate) => {
            const name = nameOf(db, candidate.employeeId)
            return (
              <tr key={candidate.employeeId} className="border-t align-top">
                <th scope="row" className="py-2 pr-3 font-medium">
                  {name}
                </th>
                <td className="py-2 pr-3">
                  {candidate.violations.map((violation) => (
                    <p key={violation.message}>{violation.message}</p>
                  ))}
                </td>
                <td className="py-2 text-right">
                  {plannedEmployeeId(item) === candidate.employeeId ? (
                    <span className="text-xs font-semibold text-amber-800">Overridden</span>
                  ) : (
                    <Button variant="outline" size="sm" onClick={() => onOverride(candidate)}>
                      Override{' '}<span className="sr-only">with {name}</span>
                    </Button>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </details>
  )
}
