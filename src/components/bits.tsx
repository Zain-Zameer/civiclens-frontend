/**
 * Shared building blocks. Every value comes from tokens (DESIGN.md, Components):
 * no hex, no white/black, no arbitrary pixel sizes.
 */
import {
  ArrowClockwise,
  Check,
  CircleNotch,
  Drop,
  Lightbulb,
  RoadHorizon,
  Trash,
  WarningCircle,
  Waves,
  type Icon,
} from '@phosphor-icons/react'
import { useId, useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { Link } from 'react-router-dom'

import { CATEGORY, STATUS_META, cn } from '../lib/ui'
import type { Category, Status } from '../lib/types'
import { SeverityIcon, SeverityMeter, sevClasses } from './severity'

export { SeverityMeter, SeverityIcon, SeverityBadge } from './severity'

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

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger'

const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 rounded-input font-semibold press focus-ring disabled:cursor-not-allowed'
const BUTTON_SIZE = {
  md: 'min-h-control px-5 text-body',
  sm: 'min-h-control-sm px-4 text-label',
}
const BUTTON_LOOK: Record<Variant, string> = {
  primary: 'bg-primary text-on-primary hover:bg-primary-hover disabled:bg-fill disabled:text-muted-foreground',
  secondary:
    'border-1.5 border-ink bg-surface text-ink hover:bg-fill disabled:border-line2 disabled:text-muted-foreground',
  quiet: 'text-ink2 hover:bg-fill hover:text-ink disabled:text-muted-foreground',
  danger: 'bg-danger text-on-danger hover:opacity-90 disabled:bg-fill disabled:text-muted-foreground',
}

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
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(BUTTON_BASE, BUTTON_SIZE[size], BUTTON_LOOK[variant], full && 'w-full', className)}
      {...rest}
    >
      {loading ? <CircleNotch size={20} className="animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  )
}

/** A button-looking link, for navigation (keeps real link semantics). */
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
    <Link
      to={to}
      replace={replace}
      onClick={onClick}
      className={cn(BUTTON_BASE, BUTTON_SIZE[size], BUTTON_LOOK[variant], full && 'w-full', className)}
    >
      {icon}
      {children}
    </Link>
  )
}

/** Inline text action. Pass `to` for navigation (renders a Link). 44px tall hit area. */
export function TextLink({
  children,
  onClick,
  to,
  className,
}: {
  children: ReactNode
  onClick?: () => void
  to?: string
  className?: string
}) {
  const cls = cn(
    'inline-flex min-h-tap items-center rounded-tag px-1 -mx-1 font-semibold text-primary underline-offset-4 press focus-ring hover:underline',
    className,
  )
  if (to) {
    return (
      <Link to={to} onClick={onClick} className={cls}>
        {children}
      </Link>
    )
  }
  return (
    <button type="button" onClick={onClick} className={cls}>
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
        'grid size-tap shrink-0 place-items-center rounded-full press',
        tone === 'media'
          ? 'bg-media/70 text-on-media hover:bg-media/85 focus-ring-media outline-none'
          : 'text-ink hover:bg-fill focus-ring',
        className,
      )}
    >
      {children}
    </button>
  )
}

/* ----------------------------------------------------------------- fields */

const FIELD_BOX =
  'w-full rounded-input border-1.5 bg-surface px-4 text-body text-ink placeholder:text-muted-foreground transition duration-fast ease-out focus:outline-none'

function fieldState(show: boolean) {
  return show
    ? 'border-danger focus:border-danger focus:shadow-focus-danger'
    : 'border-line2 focus:border-primary focus:shadow-focus'
}

type FieldProps = {
  label: string
  helper?: string
  error?: string
  /** set true when the form was submitted, so errors show even if untouched */
  showErrors?: boolean
  right?: ReactNode
} & InputHTMLAttributes<HTMLInputElement>

export function Field({ label, helper, error, showErrors, right, className, onBlur, ...props }: FieldProps) {
  const id = useId()
  const [touched, setTouched] = useState(false)
  const show = !!error && (touched || !!showErrors)
  const msg = show ? error : helper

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
          aria-describedby={msg ? `${id}-help` : undefined}
          className={cn(FIELD_BOX, 'h-control', fieldState(show), right ? 'pr-20' : undefined, className)}
        />
        {right && <div className="absolute inset-y-0 right-2 flex items-center">{right}</div>}
      </div>
      {msg && (
        <p
          id={`${id}-help`}
          className={cn('mt-1.5 text-small', show ? 'text-danger' : 'text-ink2')}
          role={show ? 'alert' : undefined}
        >
          {msg}
        </p>
      )}
    </div>
  )
}

export function TextArea({
  label,
  helper,
  className,
  ...props
}: { label: string; helper?: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-label text-ink">
        {label}
      </label>
      <textarea
        id={id}
        {...props}
        aria-describedby={helper ? `${id}-help` : undefined}
        className={cn(FIELD_BOX, 'min-h-24 resize-none py-3', fieldState(false), className)}
      />
      {helper && (
        <p id={`${id}-help`} className="mt-1.5 text-small text-ink2">
          {helper}
        </p>
      )}
    </div>
  )
}

/** On/off switch with a 44px hit area and real switch semantics. */
export function Switch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  description?: string
}) {
  const id = useId()
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-describedby={description ? `${id}-d` : undefined}
      onClick={() => onChange(!checked)}
      className="flex min-h-tap w-full items-center gap-4 rounded-input text-left press focus-ring"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-body font-semibold text-ink">{label}</span>
        {description && (
          <span id={`${id}-d`} className="block text-small text-ink2">
            {description}
          </span>
        )}
      </span>
      <span
        aria-hidden
        className={cn(
          'relative h-8 w-14 shrink-0 rounded-full border-1.5 transition-colors duration-base ease-out',
          checked ? 'border-primary bg-primary' : 'border-line2 bg-fill',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 size-6 rounded-full shadow-card transition-transform duration-base ease-out',
            checked ? 'translate-x-6 bg-on-primary' : 'translate-x-0.5 bg-surface',
          )}
        />
      </span>
    </button>
  )
}

/** One choice out of a few, like System / Light / Dark. */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string; icon?: ReactNode }[]
  label: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-input bg-fill p-1">
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cn(
              'inline-flex min-h-tap items-center justify-center gap-1.5 rounded-tag px-2 text-label press focus-ring',
              on ? 'border-1.5 border-ink bg-surface font-bold text-ink shadow-card' : 'border-1.5 border-transparent text-ink2 hover:text-ink',
            )}
          >
            {o.icon}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ tags */

export function StatusTag({ status, className }: { status: Status; className?: string }) {
  const meta = STATUS_META[status]
  const done = status === 'resolved'
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-caption',
        done ? 'bg-primary-tint text-primary' : 'bg-fill text-ink2',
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
        'inline-flex min-h-tap shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-label press focus-ring',
        active ? 'border-primary bg-primary-tint text-primary' : 'border-line2 bg-surface text-ink2 hover:bg-fill',
        className,
      )}
    >
      {active ? <Check size={16} weight='bold' aria-hidden /> : icon}
      {children}
    </button>
  )
}

/* ------------------------------------------------------ loading / states */

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        'relative overflow-hidden bg-fill shimmer-sweep',
        // a radius passed in wins (Tailwind orders the token radii after rounded-full)
        !/\brounded-/.test(className ?? '') && 'rounded-input',
        className,
      )}
    />
  )
}

/** Wrap a group of skeletons: one polite "Loading" for screen readers. */
export function LoadingGroup({ children, label = 'Loading', className }: { children: ReactNode; label?: string; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={className}>
      <span className="sr-only">{label}…</span>
      {children}
    </div>
  )
}

export function SkeletonCard() {
  return (
    <div className="card flex gap-3 p-4" aria-hidden>
      <Skeleton className="size-thumb shrink-0" />
      <div className="flex-1 space-y-2.5 py-1">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3.5 w-1/2" />
        <Skeleton className="h-3.5 w-2/5" />
      </div>
    </div>
  )
}

export function EmptyState({
  icon,
  illustration,
  title,
  body,
  action,
  as: H = 'h2',
  className,
}: {
  icon?: ReactNode
  /** a scene from components/illustrations; replaces the icon and sits on a
   *  white card so its canvas blob reads against the screen background */
  illustration?: ReactNode
  title: string
  body: string
  action?: ReactNode
  as?: 'h2' | 'h3'
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center text-center',
        illustration ? 'rounded-lg bg-card px-5 pb-6 pt-4' : 'px-6 py-10',
        className,
      )}
    >
      {illustration ? (
        <div className="mb-2 w-full max-w-[16rem]">{illustration}</div>
      ) : (
        <div className="mb-4 grid size-14 place-items-center rounded-full bg-fill text-ink2">{icon}</div>
      )}
      <H className="text-section text-ink">{title}</H>
      <p className="mt-1.5 max-w-prose text-body text-ink2">{body}</p>
      {action && <div className="mt-5 w-full max-w-xs">{action}</div>}
    </div>
  )
}

/** A failed load. Never let a failure look like "nothing here". */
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
      <div role="alert" className={cn('flex items-start gap-3 rounded-card border border-danger/40 bg-danger-tint p-4', className)}>
        <WarningCircle size={22} weight="fill" className="mt-0.5 shrink-0 text-danger" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-label text-ink">{title}</p>
          <p className="mt-0.5 text-small text-ink2">{body}</p>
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
    <div role="alert" className={cn('flex flex-col items-center px-6 py-10 text-center', className)}>
      <div className="mb-4 grid size-14 place-items-center rounded-full bg-danger-tint text-danger">
        <WarningCircle size={28} weight="fill" aria-hidden />
      </div>
      <h2 className="text-section text-ink">{title}</h2>
      <p className="mt-1.5 max-w-prose text-body text-ink2">{body}</p>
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

/* -------------------------------------------------------------- sections */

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
    <div className="mb-3 flex min-h-tap items-center justify-between gap-3">
      <H id={id} className="text-section text-ink">
        {children}
      </H>
      {right}
    </div>
  )
}

export function StatCard({
  label,
  value,
  icon,
  emphasis,
  className,
}: {
  label: string
  value: ReactNode
  icon?: ReactNode
  /** draws the number in danger red; use only for counts of urgent things */
  emphasis?: boolean
  className?: string
}) {
  return (
    <div className={cn('card min-w-0 px-3 py-3', className)}>
      <div className={cn('num flex items-center gap-1.5 truncate text-stat', emphasis ? 'text-danger' : 'text-ink')}>
        {icon}
        {value}
      </div>
      <div className="mt-1.5 text-tiny text-ink2">{label}</div>
    </div>
  )
}

/** Sticky bottom bar for a screen's primary action, inside thumb reach. */
export function ActionBar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'sticky bottom-0 z-sticky mt-auto border-t border-line bg-surface px-screen pt-3 safe-bottom-lg',
        className,
      )}
    >
      {children}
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
  const c = sevClasses(severity)
  return (
    <div className="relative overflow-hidden rounded-card border border-line bg-surface shadow-card">
      <div className="flex items-center gap-3 px-4 pb-3.5 pt-4">
        <span className={cn('relative grid size-11 shrink-0 place-items-center rounded-input', c.tint, c.text)}>
          <CategoryIcon category={category} size={22} />
          <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full bg-surface">
            <SeverityIcon value={severity} size={14} />
          </span>
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-tiny text-ink2">Reference</p>
          <p className="num text-section text-ink">{reference}</p>
        </div>
        <StatusTag status={status} />
      </div>

      {/* tear line with the punched notches of a real ticket */}
      <div className="relative" aria-hidden>
        <span className="absolute -left-2 top-1/2 size-4 -translate-y-1/2 rounded-full border border-line bg-bg" />
        <span className="absolute -right-2 top-1/2 size-4 -translate-y-1/2 rounded-full border border-line bg-bg" />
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
    <span className="inline-flex items-center gap-1.5 rounded-full bg-fill px-2.5 py-1 text-caption text-ink2">
      <CategoryIcon category={category} size={14} />
      {CATEGORY[category].short}
    </span>
  )
}
