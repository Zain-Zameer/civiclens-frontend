/* Shared building blocks for the redesigned citizen screens (target.md §6). */
import { CaretLeft, CaretRight } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { useDocumentTitle } from '@/components/shell'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { haptic } from '@/lib/ui'
import { cn } from '@/lib/utils'

/** Tab-root header: large title over a gray subtitle, one control on the right. */
export function ScreenHeader({
  title,
  subtitle,
  right,
  docTitle,
}: {
  title: ReactNode
  subtitle?: ReactNode
  right?: ReactNode
  docTitle?: string
}) {
  useDocumentTitle(docTitle ?? (typeof title === 'string' ? title : undefined))
  return (
    <header className="z-sticky flex items-center gap-3 bg-background px-screen pb-3 pt-[max(env(safe-area-inset-top),1.25rem)]">
      <div className="min-w-0 flex-1">
        <h1 className="text-title text-foreground outline-none">{title}</h1>
        {subtitle && <p className="text-callout text-muted-foreground">{subtitle}</p>}
      </div>
      {right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
    </header>
  )
}

export function SectionHeader({ id, to, children }: { id: string; to?: string; children: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 id={id} className="text-heading text-foreground">
        {children}
      </h2>
      {to && (
        <Button asChild variant="outline" size="sm" className="h-8 gap-1 px-3 font-medium">
          <Link to={to} onClick={() => haptic(8)}>
            See all
            <CaretRight size={14} weight="bold" aria-hidden />
          </Link>
        </Button>
      )}
    </div>
  )
}

/** A failed load, said plainly, with a retry. Never looks like "nothing here". */
export function InlineError({
  title,
  body = 'Check your connection and try again.',
  onRetry,
  retrying,
}: {
  title: string
  body?: string
  onRetry: () => void
  retrying: boolean
}) {
  return (
    <Card className="flex items-center gap-3 p-4" role="alert">
      <div className="min-w-0 flex-1">
        <p className="text-headline text-foreground">{title}</p>
        <p className="text-callout text-muted-foreground">{body}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry} disabled={retrying}>
        {retrying ? 'Trying…' : 'Try again'}
      </Button>
    </Card>
  )
}

/**
 * Pill filters (target.md §3, Reference A chips): the active one is ink,
 * the rest white. Buttons with aria-pressed, in a labelled group.
 */
export function FilterChips<K extends string>({
  label,
  options,
  value,
  onChange,
  counts,
}: {
  label: string
  options: [K, string][]
  value: K
  onChange: (k: K) => void
  counts?: Record<K, number>
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-2 overflow-x-auto px-screen pb-1 no-scrollbar">
      {options.map(([key, text]) => {
        const active = key === value
        return (
          <button
            key={key}
            type="button"
            aria-pressed={active}
            onClick={() => {
              haptic(6)
              onChange(key)
            }}
            className={cn(
              'inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-callout font-medium press focus-ring',
              active ? 'bg-primary text-primary-foreground' : 'bg-card text-foreground hover:bg-card/80',
            )}
          >
            {text}
            {counts && (
              <span className={cn('num', active ? 'text-primary-foreground/70' : 'text-muted-foreground')}>
                {counts[key]}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Header for a task flow (Reference B "Transactions"): a round back button,
 * the title centred, and an optional control on the right. The h1 takes
 * focus on each step change, so it stays outline-free.
 */
export function FlowHeader({
  title,
  onBack,
  backLabel = 'Go back',
  right,
  docTitle,
}: {
  title: string
  onBack: () => void
  backLabel?: string
  right?: ReactNode
  docTitle?: string
}) {
  useDocumentTitle(docTitle ?? title)
  return (
    <header className="z-sticky grid grid-cols-[2.75rem_1fr_2.75rem] items-center gap-2 bg-background px-screen pb-3 pt-[max(env(safe-area-inset-top),0.75rem)]">
      <Button
        variant="outline"
        size="icon"
        aria-label={backLabel}
        onClick={() => {
          haptic(8)
          onBack()
        }}
      >
        <CaretLeft size={20} weight="bold" aria-hidden />
      </Button>
      <h1 className="truncate text-center text-headline text-foreground outline-none">{title}</h1>
      <div className="flex justify-end">{right}</div>
    </header>
  )
}

/** The sticky bottom area holding a flow's actions: white, lifted, safe-area aware. */
export function ActionArea({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'sticky bottom-0 z-sticky mt-auto rounded-t-xl bg-card px-screen pt-4 shadow-overlay safe-bottom-lg',
        className,
      )}
    >
      {children}
    </div>
  )
}
