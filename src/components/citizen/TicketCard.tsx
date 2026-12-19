import { CategoryIcon } from '@/components/bits'
import { StatusBadge } from '@/components/citizen/ReportRow'
import { SeverityBar } from '@/components/severity'
import type { Category, Status } from '@/lib/types'
import type { ReactNode } from 'react'

/**
 * The quotable reference, drawn as a ticket (redesign v2): white card, a
 * yellow dashed road-marking tear line with punched notches, severity below.
 */
export function TicketCard({
  reference,
  category,
  severity,
  status,
  children,
}: {
  reference: string
  category: Category
  severity: number
  status: Status
  children?: ReactNode
}) {
  return (
    <div className="relative overflow-hidden rounded-lg bg-card">
      <div className="flex items-center gap-3 px-5 pb-4 pt-5">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-muted text-foreground" aria-hidden>
          <CategoryIcon category={category} size={24} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-caption text-muted-foreground">Reference</p>
          <p className="num text-title font-bold tracking-tight text-foreground">{reference}</p>
        </div>
        <StatusBadge status={status} />
      </div>

      {/* tear line with the punched notches of a real ticket */}
      <div className="relative" aria-hidden>
        <span className="absolute -left-2.5 top-1/2 size-5 -translate-y-1/2 rounded-full bg-background" />
        <span className="absolute -right-2.5 top-1/2 size-5 -translate-y-1/2 rounded-full bg-background" />
        <div className="mx-5 border-t-2 border-dashed border-accent" />
      </div>

      <div className="px-5 pb-5 pt-4">
        <p className="mb-2 text-caption text-muted-foreground">How serious</p>
        <SeverityBar value={severity} />
        {children}
      </div>
    </div>
  )
}
