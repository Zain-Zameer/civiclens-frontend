import { Check } from '@phosphor-icons/react'

import { cn } from '../../lib/ui'

/**
 * Where you are in a short flow: four labelled segments (Photo, Place, Check,
 * Send). Done steps are ink with a check, the current one is ink with a
 * semibold label, later ones are a hairline (target.md §6). Position never relies on colour alone: the
 * check, the weight and "Step 2 of 4" for screen readers carry it too.
 */
export function StepIndicator({
  steps,
  current,
  complete = false,
  className,
}: {
  steps: readonly string[]
  /** 0-based index of the step on screen */
  current: number
  /** every step done (the success screen) */
  complete?: boolean
  className?: string
}) {
  return (
    <ol aria-label="Report progress" className={cn('grid auto-cols-fr grid-flow-col gap-2', className)}>
      {steps.map((label, i) => {
        const done = complete || i < current
        const now = !complete && i === current
        return (
          <li key={label} aria-current={now ? 'step' : undefined} className="min-w-0">
            <span
              aria-hidden
              className={cn(
                'block h-1 rounded-full transition-colors duration-base ease-out',
                done || now ? 'bg-foreground' : 'bg-border',
              )}
            />
            <span
              className={cn(
                'mt-1.5 flex items-center gap-1 truncate text-caption',
                done ? 'text-foreground' : now ? 'font-semibold text-foreground' : 'text-muted-foreground',
              )}
            >
              {done && <Check size={12} weight="bold" aria-hidden />}
              <span className="sr-only">
                {done ? 'Done: ' : now ? `Step ${i + 1} of ${steps.length}, current: ` : 'Not yet: '}
              </span>
              {label}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
