import { ArrowLeftRight, OctagonAlert, ShieldAlert, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { AppointmentState } from '@/domain/appointment-state'

/** How each appointment state looks; blocks and the legend both read this table. */
export const STATE_PRESENTATION: Record<AppointmentState, { label: string; className: string }> = {
  assigned: {
    label: 'Assigned',
    className: 'border-border border-l-4 border-l-primary bg-white',
  },
  reassigned: {
    label: 'Reassigned',
    className: 'border-primary/25 border-l-4 border-l-primary bg-secondary',
  },
  unresolved: {
    label: 'Unresolved',
    className:
      'border-2 border-red-600 text-red-950 bg-[repeating-linear-gradient(-45deg,var(--color-red-100)_0_6px,var(--color-white)_6px_12px)]',
  },
  conflict: {
    label: 'Assignee absent',
    className: 'border-2 border-amber-600 bg-amber-50 text-amber-950',
  },
  override: {
    label: 'Override',
    className: 'border-2 border-amber-600 border-l-8 bg-amber-50 text-amber-950',
  },
  proposed: {
    label: 'Proposed',
    className: 'border-2 border-dashed border-primary/60 bg-white',
  },
}

/** States whose blocks carry an icon, so they stay distinguishable without colour. */
export const STATE_ICON: Partial<Record<AppointmentState, LucideIcon>> = {
  reassigned: ArrowLeftRight,
  unresolved: OctagonAlert,
  conflict: TriangleAlert,
  override: ShieldAlert,
}

export const ABSENCE_SHADING_CLASS =
  'bg-[repeating-linear-gradient(-45deg,var(--color-zinc-200)_0_6px,var(--color-zinc-50)_6px_12px)]'
