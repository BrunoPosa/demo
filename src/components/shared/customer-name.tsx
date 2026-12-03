import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/**
 * Customers and cleaners both have ordinary Finnish names, so customer names are
 * always italic: a supervisor can tell "who is cleaning" from "whose home" at a glance.
 */
export function CustomerName({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('italic', className)}>{children}</span>
}
