import { Check } from '@phosphor-icons/react'
import { motion } from 'framer-motion'

import { STATUS_META, TIMELINE, cn, dur, ease, stagger, stamp } from '../lib/ui'
import type { Status, StatusEvent } from '../lib/types'

const FAILED_PREFIX = /^AI verification failed\s*[—-]\s*/

/** A refused after-photo, logged as a status event with this note prefix. */
export function isFailedCheck(e: StatusEvent) {
  return FAILED_PREFIX.test(e.note ?? '')
}

/**
 * Redesign v2 (target.md §5, Reference C timeline): a thin grey line, small
 * ink dots for done steps, a larger yellow dot and a larger label for the
 * current one, pale dots for what is still to come.
 */
export function StatusTimeline({
  status,
  events,
  createdAt,
  showChecks = false,
}: {
  status: Status
  events: StatusEvent[]
  createdAt: string
  /** officials also see after-photos the AI did not accept */
  showChecks?: boolean
}) {
  const rejected = status === 'rejected'
  const current = rejected ? 0 : Math.max(0, TIMELINE.indexOf(status))

  // A refused after-photo is logged with the case's *current* status, so it must not stand in
  // for that step (it would re-date "Sent" and swap its text for the failure note).
  const checks = events.filter(isFailedCheck)
  const steps = events.filter((e) => !isFailedCheck(e))

  const eventFor = (s: Status) =>
    [...steps].reverse().find((e) => e.status === s) ??
    (s === 'submitted' ? ({ created_at: createdAt } as Partial<StatusEvent>) : undefined)

  return (
    <ol aria-label="Where this report has got to">
      {TIMELINE.map((step, i) => {
        const done = i < current || (i === current && status === 'resolved')
        const active = i === current && status !== 'resolved'
        const reached = i <= current
        const meta = STATUS_META[step]
        const event = eventFor(step)
        const last = i === TIMELINE.length - 1

        return (
          <li key={step} className="relative flex gap-3.5 pb-5 last:pb-0">
            {!last && (
              <span className="absolute bottom-0 left-2 top-5 -ml-px w-0.5 bg-border" aria-hidden>
                <motion.span
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: i < current ? 1 : 0 }}
                  transition={{ delay: 0.06 + i * stagger, duration: dur.slow, ease }}
                  className="block size-full origin-top bg-foreground"
                />
              </span>
            )}

            <span className="relative z-raised grid h-6 w-4 shrink-0 place-items-center" aria-hidden>
              {active ? (
                <span className="size-4 rounded-full bg-accent ring-4 ring-accent/30" />
              ) : (
                <span className={cn('grid size-3 place-items-center rounded-full', reached ? 'bg-foreground' : 'bg-border')}>
                  {done && i === TIMELINE.length - 1 && <Check size={8} weight="bold" className="text-card" />}
                </span>
              )}
            </span>

            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  active ? 'text-heading text-foreground' : 'text-body font-medium',
                  !active && (reached ? 'text-foreground' : 'text-muted-foreground'),
                )}
              >
                <span className="sr-only">{done ? 'Done: ' : active ? 'Current step: ' : 'Not yet: '}</span>
                {meta.label}
              </p>
              {reached && event?.created_at && (
                <p className="num text-caption text-muted-foreground">{stamp(event.created_at)}</p>
              )}
              <p className="mt-0.5 text-callout text-muted-foreground">{(reached && event?.note) || meta.blurb}</p>
              {reached && event?.image_url && (
                <img
                  src={event.image_url}
                  alt={`Photo attached to “${meta.label}”`}
                  loading="lazy"
                  className="mt-2.5 aspect-photo w-32 rounded-md object-cover"
                />
              )}
            </div>
          </li>
        )
      })}

      {showChecks &&
        checks.map((e) => (
          <li key={e.id} className="mt-1 rounded-md bg-muted p-3.5 text-callout text-muted-foreground">
            <span className="font-semibold text-foreground">Fix photo not accepted</span>
            <span className="num"> · {stamp(e.created_at)}</span>
            <span className="mt-0.5 block">{e.note?.replace(FAILED_PREFIX, '').trim()}</span>
          </li>
        ))}

      {rejected && (
        <li className="mt-1 rounded-md bg-muted p-3.5 text-callout text-foreground">
          This report was closed without work.{' '}
          {[...events].reverse().find((e) => e.status === 'rejected')?.note ?? ''}
        </li>
      )}
    </ol>
  )
}
