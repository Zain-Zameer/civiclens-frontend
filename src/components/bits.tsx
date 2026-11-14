import { motion } from 'framer-motion'
import {
  CircleNotch,
  Drop,
  Lightbulb,
  RoadHorizon,
  Trash,
  Waves,
  type Icon,
} from '@phosphor-icons/react'
import { useId, useState, type InputHTMLAttributes, type ReactNode } from 'react'

import { CATEGORY, SEVERITY, cn, ease, sev, sevLevel, STATUS_META } from '../lib/ui'
import type { Category, Status } from '../lib/types'

/* ------------------------------------------------------------------ icons */

const CATEGORY_ICON: Record<Category, Icon> = {
  pothole: RoadHorizon,
  garbage: Trash,
  streetlight: Lightbulb,
  waterlogging: Waves,
  sewage: Drop,
}

export function CategoryIcon({ category, size = 24 }: { category: Category; size?: number }) {
  const Ico = CATEGORY_ICON[category] ?? RoadHorizon
  return <Ico size={size} aria-hidden />
}

/* ---------------------------------------------------------------- buttons */

type ButtonProps = {
  children: ReactNode
  onClick?: () => void
  type?: 'button' | 'submit'
  variant?: 'primary' | 'secondary' | 'quiet' | 'danger'
  disabled?: boolean
  loading?: boolean
  full?: boolean
  className?: string
  'aria-label'?: string
}

export function Button({
  children,
  onClick,
  type = 'button',
  variant = 'primary',
  disabled,
  loading,
  full = true,
  className,
  ...rest
}: ButtonProps) {
  const base =
    'inline-flex min-h-[56px] items-center justify-center gap-2 rounded-input px-5 text-body font-semibold press focus-ring'
  const look = {
    primary: 'bg-primary text-on-primary hover:bg-primary-hover disabled:bg-line2 disabled:text-white',
    secondary:
      'border-[1.5px] border-ink bg-surface text-ink hover:bg-fill disabled:border-line2 disabled:text-muted',
    quiet: 'text-ink2 hover:bg-fill disabled:text-muted',
    danger: 'bg-danger text-white hover:brightness-95 disabled:bg-line2 disabled:text-white',
  }[variant]

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={cn(base, look, full && 'w-full', 'disabled:cursor-not-allowed', className)}
      {...rest}
    >
      {loading && <CircleNotch size={20} className="animate-spin" aria-hidden />}
      {children}
    </button>
  )
}

export function TextLink({
  children,
  onClick,
  className,
}: {
  children: ReactNode
  onClick?: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded font-semibold text-primary underline-offset-2 press focus-ring active:underline',
        className,
      )}
    >
      {children}
    </button>
  )
}

export function IconButton({
  children,
  onClick,
  label,
  className,
}: {
  children: ReactNode
  onClick?: () => void
  label: string
  className?: string
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        'grid h-12 w-12 place-items-center rounded-full text-ink press focus-ring hover:bg-fill',
        className,
      )}
    >
      {children}
    </button>
  )
}

/* ----------------------------------------------------------------- fields */

type FieldProps = {
  label: string
  helper?: string
  error?: string
  /** set true when the form was submitted, so errors show even if untouched */
  showErrors?: boolean
  right?: ReactNode
} & InputHTMLAttributes<HTMLInputElement>

export function Field({
  label,
  helper,
  error,
  showErrors,
  right,
  className,
  onBlur,
  ...props
}: FieldProps) {
  const id = useId()
  const [touched, setTouched] = useState(false)
  const show = !!error && (touched || !!showErrors)

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-label text-ink">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          {...props}
          onBlur={(e) => {
            setTouched(true)
            onBlur?.(e)
          }}
          aria-invalid={show || undefined}
          aria-describedby={`${id}-help`}
          className={cn(
            'h-[54px] w-full rounded-input border-[1.5px] bg-surface px-4 text-body text-ink',
            'placeholder:text-muted',
            'transition-[border-color,box-shadow] duration-200 ease-out focus:outline-none',
            show
              ? 'border-danger focus:border-danger focus:shadow-[0_0_0_3px_rgb(var(--danger)/0.14)]'
              : 'border-line2 focus:border-primary focus:shadow-[0_0_0_3px_rgb(var(--primary-tint))]',
            right ? 'pr-20' : undefined,
            className,
          )}
        />
        {right && <div className="absolute inset-y-0 right-3 flex items-center">{right}</div>}
      </div>
      <p
        id={`${id}-help`}
        className={cn('mt-1.5 text-small', show ? 'text-danger' : 'text-ink2')}
        role={show ? 'alert' : undefined}
      >
        {show ? error : helper}
      </p>
    </div>
  )
}

/* -------------------------------------------------------- how serious bar */

export function SeverityMeter({
  value,
  showWord = true,
  className,
  compact,
}: {
  value: number
  showWord?: boolean
  className?: string
  compact?: boolean
}) {
  const level = sevLevel(value)
  const meta = SEVERITY[level]
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <div className="flex gap-[3px]" aria-hidden>
        {[1, 2, 3, 4, 5].map((n) => (
          <motion.span
            key={n}
            initial={{ opacity: 0, scaleY: 0.4 }}
            animate={{ opacity: 1, scaleY: 1 }}
            transition={{ delay: 0.03 * n, duration: 0.22, ease }}
            className={cn('rounded-[2px]', compact ? 'h-2 w-[7px]' : 'h-2.5 w-[9px]')}
            style={{
              background: n <= level ? `rgb(var(${meta.varName}))` : 'rgb(var(--fill))',
              border: n <= level ? 'none' : '1px solid rgb(var(--border))',
            }}
          />
        ))}
      </div>
      {showWord && (
        <span className={cn('whitespace-nowrap font-semibold text-ink', compact ? 'text-tiny' : 'text-small')}>
          <span className="num">{level}</span> · {meta.label}
        </span>
      )}
      <span className="sr-only">How serious: {level} of 5, {meta.label}</span>
    </div>
  )
}

/* ------------------------------------------------------------------ tags */

export function StatusTag({ status, className }: { status: Status; className?: string }) {
  const meta = STATUS_META[status]
  const done = status === 'resolved'
  const closed = status === 'rejected'
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-1 text-tiny font-semibold',
        done
          ? 'bg-primary-tint text-primary'
          : closed
            ? 'bg-fill text-muted'
            : 'bg-fill text-ink2',
        className,
      )}
    >
      {meta.label}
    </span>
  )
}

export function Chip({
  active,
  children,
  onClick,
  className,
}: {
  active?: boolean
  children: ReactNode
  onClick?: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'min-h-[40px] shrink-0 whitespace-nowrap rounded-full border px-4 text-small font-semibold press focus-ring',
        active
          ? 'border-primary bg-primary-tint text-primary'
          : 'border-line bg-surface text-ink2 hover:bg-fill',
        className,
      )}
    >
      {children}
    </button>
  )
}

/* ------------------------------------------------------------- skeletons */

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-input bg-fill',
        'after:absolute after:inset-0 after:bg-[linear-gradient(90deg,transparent,rgb(var(--surface)/.85),transparent)] after:bg-[length:200%_100%] after:animate-shimmer',
        className,
      )}
    />
  )
}

export function SkeletonCard() {
  return (
    <div className="card flex gap-3 p-4">
      <Skeleton className="h-[72px] w-[72px] shrink-0 rounded-input" />
      <div className="flex-1 space-y-2.5 py-1">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3.5 w-1/2" />
        <Skeleton className="h-3.5 w-2/5" />
      </div>
    </div>
  )
}

/* ----------------------------------------------------------- empty state */

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: ReactNode
  title: string
  body: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-primary-tint text-primary">
        {icon}
      </div>
      <h3 className="text-section text-ink">{title}</h3>
      <p className="mt-1.5 max-w-[19rem] text-body text-ink2">{body}</p>
      {action && <div className="mt-5 w-full max-w-[17rem]">{action}</div>}
    </div>
  )
}

/* -------------------------------------------------------------- sections */

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-section text-ink">{children}</h2>
      {right}
    </div>
  )
}

export function StatCard({
  label,
  value,
  tone,
}: {
  label: string
  value: ReactNode
  tone?: string
}) {
  return (
    <div className="card px-3 py-3">
      <div className="num text-stat text-ink" style={tone ? { color: tone } : undefined}>
        {value}
      </div>
      <div className="mt-1 text-tiny text-ink2">{label}</div>
    </div>
  )
}

/* ------------------------------------------------------------ the ticket */

/** The signature element: a readable reference citizens can quote,
 *  drawn as a ticket stub with a dashed road-marking tear line. */
export function TicketStub({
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
  const meta = sev(severity)
  return (
    <div className="relative overflow-hidden rounded-card border border-line bg-surface shadow-card">
      <div className="flex items-center gap-3 px-4 pb-3.5 pt-4">
        <span
          className="grid h-11 w-11 shrink-0 place-items-center rounded-input text-white"
          style={{ background: meta.color }}
        >
          <CategoryIcon category={category} size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-tiny text-ink2">Reference</p>
          <p className="num text-section text-ink">{reference}</p>
        </div>
        <StatusTag status={status} />
      </div>

      {/* tear line with the punched notches of a real ticket */}
      <div className="relative">
        <span className="absolute -left-2 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border border-line bg-bg" />
        <span className="absolute -right-2 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border border-line bg-bg" />
        <div className="tear-line mx-4" />
      </div>

      <div className="px-4 pb-4 pt-3.5">
        <p className="mb-2 text-tiny text-ink2">How serious</p>
        <SeverityMeter value={severity} />
        {children}
      </div>
    </div>
  )
}

/* --------------------------------------------------------------- helpers */

export function CategoryBadge({ category }: { category: Category }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-fill px-2.5 py-1 text-tiny font-semibold text-ink2">
      <CategoryIcon category={category} size={14} />
      {CATEGORY[category].short}
    </span>
  )
}
