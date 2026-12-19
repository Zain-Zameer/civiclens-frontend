/* Small presentation helpers for the official screens (redesign v2). */
import { Check } from '@phosphor-icons/react'
import { useId, type ReactNode, type TextareaHTMLAttributes } from 'react'

import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

/**
 * A pill filter/choice: ink when on (with a tick, so it never relies on
 * colour), white otherwise. Same semantics as the old Chip (aria-pressed).
 */
export function PillToggle({
  active,
  children,
  onClick,
  icon,
  className,
}: {
  active?: boolean
  children: ReactNode
  onClick?: () => void
  icon?: ReactNode
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-left text-callout font-medium press focus-ring',
        active ? 'bg-primary text-primary-foreground' : 'bg-card text-foreground hover:bg-card/70',
        className,
      )}
    >
      {active ? <Check size={16} weight="bold" aria-hidden /> : icon}
      {children}
    </button>
  )
}

/** Label + filled textarea + helper line, wired for screen readers. */
export function LabelledTextarea({
  label,
  helper,
  ...props
}: { label: string; helper?: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-headline text-foreground">
        {label}
      </label>
      <Textarea id={id} aria-describedby={helper ? `${id}-help` : undefined} {...props} />
      {helper && (
        <p id={`${id}-help`} className="mt-1.5 text-callout text-muted-foreground">
          {helper}
        </p>
      )}
    </div>
  )
}

/** A soft red notice for a failed action (never the yellow status accent). */
export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-md bg-severity-dangerous-tint px-4 py-3 text-callout text-foreground">
      {children}
    </p>
  )
}
