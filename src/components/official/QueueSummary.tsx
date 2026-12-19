import { WarningOctagon } from '@phosphor-icons/react'
import { useMemo } from 'react'

import { cn } from '../../lib/utils'
import type { Complaint } from '../../lib/types'
import { Skeleton } from '../ui/skeleton'

const isOpen = (c: Complaint) => c.status !== 'resolved' && c.status !== 'rejected'

/** "45 min", "3.2 h", "4 days": short enough for a quarter of a 375px screen. */
function avgFix(rows: Complaint[]): { value: string; spoken: string } {
  const fixed = rows.filter((c) => c.resolved_at)
  if (!fixed.length) return { value: '—', spoken: 'no fixes yet' }
  const hours =
    fixed.reduce(
      (s, c) => s + (new Date(c.resolved_at!).getTime() - new Date(c.created_at).getTime()) / 3_600_000,
      0,
    ) / fixed.length
  if (hours < 1) {
    const m = Math.max(1, Math.round(hours * 60))
    return { value: `${m} min`, spoken: `${m} minutes` }
  }
  if (hours < 48) {
    const h = hours.toFixed(1)
    return { value: `${h} h`, spoken: `${h} hours` }
  }
  const d = Math.round(hours / 24)
  return { value: `${d} days`, spoken: `${d} days` }
}

export function useQueueStats(all: Complaint[]) {
  return useMemo(() => {
    const open = all.filter(isOpen)
    const weekAgo = Date.now() - 7 * 86_400_000
    return {
      open: open.length,
      urgent: open.filter((c) => c.final_severity >= 5).length,
      fixedWeek: all.filter((c) => c.resolved_at && new Date(c.resolved_at).getTime() >= weekAgo).length,
      avg: avgFix(all),
    }
  }, [all])
}

/**
 * Four numbers in one 2×2 panel (target.md: white card, big tabular numbers).
 * Half the width each, so "12.5 h" and "Fixed in 7 days" fit at 375px and at
 * Larger text. Urgent counts wear the dangerous severity ink and octagon.
 */
export function QueueSummary({ all }: { all: Complaint[] }) {
  const s = useQueueStats(all)
  const cells = [
    { label: 'Open', value: String(s.open), spoken: `${s.open} open` },
    {
      label: 'Urgent, 5 of 5',
      value: String(s.urgent),
      spoken: `${s.urgent} urgent`,
      urgent: s.urgent > 0,
    },
    { label: 'Fixed in 7 days', value: String(s.fixedWeek), spoken: `${s.fixedWeek} fixed in the last 7 days` },
    { label: 'Avg time to fix', value: s.avg.value, spoken: `average time to fix: ${s.avg.spoken}` },
  ]

  return (
    <section aria-label="Queue summary" className="grid grid-cols-2 overflow-hidden rounded-lg bg-card">
      {cells.map((c, i) => (
        <div
          key={c.label}
          className={cn('min-w-0 px-4 py-3.5', i < 2 && 'border-b border-border', i % 2 === 0 && 'border-r border-border')}
        >
          <p className="sr-only">{c.spoken}</p>
          <p
            aria-hidden
            className={cn(
              'num flex items-center gap-1.5 truncate text-display',
              c.urgent ? 'text-severity-dangerous' : 'text-foreground',
            )}
          >
            {c.urgent && <WarningOctagon size={24} weight="fill" className="shrink-0" aria-hidden />}
            {c.value}
          </p>
          <p aria-hidden className="mt-0.5 text-callout text-muted-foreground">
            {c.label}
          </p>
        </div>
      ))}
    </section>
  )
}

export function QueueSummarySkeleton() {
  return (
    <div className="grid grid-cols-2 overflow-hidden rounded-lg bg-card" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className={cn('space-y-2 px-4 py-3.5', i < 2 && 'border-b border-border', i % 2 === 0 && 'border-r border-border')}
        >
          <Skeleton className="h-8 w-12" />
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  )
}
