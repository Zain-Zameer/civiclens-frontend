/**
 * Redesign v2 building blocks for the CCTV (monitor) screens.
 *
 * Same props as the legacy components in components/bits.tsx, so the large
 * monitor screens keep their markup and logic untouched; the look comes from
 * the themed shadcn/ui Button and Skeleton and the target.md tokens (ink pill
 * buttons, white chips, flat white cards, soft red error blocks).
 */
import { ArrowClockwise, Check, CircleNotch, WarningCircle } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { Button as UIButton } from '@/components/ui/button'
import { Skeleton as UISkeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

export { EmptyState } from '@/components/bits'

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger'

const VARIANT = {
  primary: 'default',
  secondary: 'outline',
  quiet: 'ghost',
  danger: 'destructive',
} as const

const SIZE = { md: 'default', sm: 'sm' } as const

type ButtonProps = {
  children: ReactNode
  onClick?: () => void
  type?: 'button' | 'submit'
  variant?: Variant
  size?: 'md' | 'sm'
  disabled?: boolean
  loading?: boolean
  full?: boolean
  className?: string
  icon?: ReactNode
  'aria-label'?: string
  'aria-describedby'?: string
}

export function Button({
  children,
  onClick,
  type = 'button',
  variant = 'primary',
  size = 'md',
  disabled,
  loading,
  full = true,
  className,
  icon,
  ...rest
}: ButtonProps) {
  return (
    <UIButton
      type={type}
      onClick={onClick}
      variant={VARIANT[variant]}
      size={SIZE[size]}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(full && 'w-full', className)}
      {...rest}
    >
      {loading ? <CircleNotch size={20} className="animate-spin" aria-hidden /> : icon}
      {children}
    </UIButton>
  )
}

export function LinkButton({
  to,
  children,
  variant = 'primary',
  size = 'md',
  full = true,
  icon,
  className,
  replace,
  onClick,
}: {
  to: string
  children: ReactNode
  variant?: Variant
  size?: 'md' | 'sm'
  full?: boolean
  icon?: ReactNode
  className?: string
  replace?: boolean
  onClick?: () => void
}) {
  return (
    <UIButton asChild variant={VARIANT[variant]} size={SIZE[size]} className={cn(full && 'w-full', className)}>
      <Link to={to} replace={replace} onClick={onClick}>
        {icon}
        {children}
      </Link>
    </UIButton>
  )
}

/** A pill toggle or jump link: ink when active (with a tick), white otherwise. */
export function Chip({
  active,
  children,
  onClick,
  className,
  icon,
}: {
  active?: boolean
  children: ReactNode
  onClick?: () => void
  className?: string
  icon?: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-callout font-medium press focus-ring',
        active ? 'border border-primary bg-primary text-primary-foreground' : 'border border-border bg-card text-foreground hover:bg-muted',
        className,
      )}
    >
      {active ? <Check size={16} weight="bold" aria-hidden /> : icon}
      {children}
    </button>
  )
}

export function IconButton({
  children,
  onClick,
  label,
  className,
  pressed,
  tone = 'default',
}: {
  children: ReactNode
  onClick?: () => void
  label: string
  className?: string
  pressed?: boolean
  /** "media" for buttons that sit on a camera feed or photo */
  tone?: 'default' | 'media'
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'grid size-11 shrink-0 place-items-center rounded-full press',
        tone === 'media'
          ? 'bg-white/15 text-on-media backdrop-blur-sm hover:bg-white/25 focus-ring-media outline-none'
          : 'border border-border bg-card text-foreground hover:bg-muted focus-ring',
        className,
      )}
    >
      {children}
    </button>
  )
}

export function SectionTitle({
  children,
  right,
  as: H = 'h2',
  id,
}: {
  children: ReactNode
  right?: ReactNode
  as?: 'h2' | 'h3'
  id?: string
}) {
  return (
    <div className="mb-3 flex min-h-10 items-center justify-between gap-3">
      <H id={id} className="text-heading text-foreground">
        {children}
      </H>
      {right}
    </div>
  )
}

/** On the canvas a skeleton is a white block; inside white cards it is grey. */
export function Skeleton({ className }: { className?: string }) {
  return <UISkeleton className={cn(!/\brounded-/.test(className ?? '') && 'rounded-md', className)} />
}

export function LoadingGroup({
  children,
  label = 'Loading',
  className,
}: {
  children: ReactNode
  label?: string
  className?: string
}) {
  return (
    <div role="status" aria-live="polite" className={className}>
      <span className="sr-only">{label}…</span>
      {children}
    </div>
  )
}

/** A failed load, said plainly, with a retry. Never looks like "nothing here". */
export function ErrorState({
  title = "Couldn't load this",
  body = 'Check your connection and try again.',
  onRetry,
  retrying,
  action,
  compact,
  className,
}: {
  title?: string
  body?: string
  onRetry?: () => void
  retrying?: boolean
  action?: ReactNode
  compact?: boolean
  className?: string
}) {
  if (compact) {
    return (
      <div role="alert" className={cn('flex items-start gap-3 rounded-lg bg-severity-dangerous-tint p-4', className)}>
        <WarningCircle size={22} weight="fill" className="mt-0.5 shrink-0 text-destructive" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-headline text-foreground">{title}</p>
          <p className="mt-0.5 text-callout text-foreground/80">{body}</p>
        </div>
        {onRetry && (
          <Button variant="secondary" size="sm" full={false} onClick={onRetry} loading={retrying}>
            Retry
          </Button>
        )}
      </div>
    )
  }
  return (
    <div role="alert" className={cn('flex flex-col items-center rounded-lg bg-card px-6 py-10 text-center', className)}>
      <div className="mb-4 grid size-14 place-items-center rounded-full bg-severity-dangerous-tint text-destructive">
        <WarningCircle size={28} weight="fill" aria-hidden />
      </div>
      <h2 className="text-heading text-foreground">{title}</h2>
      <p className="mt-1.5 max-w-prose text-body text-muted-foreground">{body}</p>
      <div className="mt-5 flex w-full max-w-xs flex-col gap-2">
        {onRetry && (
          <Button onClick={onRetry} loading={retrying} icon={<ArrowClockwise size={20} aria-hidden />}>
            Try again
          </Button>
        )}
        {action}
      </div>
    </div>
  )
}
