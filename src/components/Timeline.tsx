import { Check } from '@phosphor-icons/react'
import { motion } from 'framer-motion'

import { STATUS_META, TIMELINE, cn, dur, ease, stagger, stamp } from '../lib/ui'
import type { Status, StatusEvent } from '../lib/types'

const FAILED_PREFIX = /^AI verification failed\s*[—-]\s*/

/** A refused after-photo, logged as a status event with this note prefix. */
export function isFailedCheck(e: StatusEvent) {
  return FAILED_PREFIX.test(e.note ?? '')
}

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
              <span className="absolute left-3 top-7 bottom-0 -ml-px w-0.5 bg-line" aria-hidden>
                <motion.span
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: i < current ? 1 : 0 }}
                  transition={{ delay: 0.06 + i * stagger, duration: dur.slow, ease }}
                  className="block size-full origin-top bg-primary"
                />
              </span>
            )}

            <span
              className={cn(
                'relative z-raised mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border-2',
                reached ? 'border-primary bg-primary text-on-primary' : 'border-line2 bg-surface',
              )}
              aria-hidden
            >
              {done && <Check size={13} weight="bold" />}
              {active && <span className="size-2 rounded-full bg-on-primary" />}
            </span>

            <div className="min-w-0 flex-1">
              <p className={cn('text-body font-semibold', reached ? 'text-ink' : 'text-ink2')}>
                <span className="sr-only">{done ? 'Done: ' : active ? 'Current step: ' : 'Not yet: '}</span>
                {meta.label}
                {reached && event?.created_at && (
                  <span className="num font-normal text-ink2"> · {stamp(event.created_at)}</span>
                )}
              </p>
              <p className={cn('mt-0.5 text-small', reached ? 'text-ink2' : 'text-muted-foreground')}>
                {(reached && event?.note) || meta.blurb}
              </p>
              {reached && event?.image_url && (
                <img
                  src={event.image_url}
                  alt={`Photo attached to “${meta.label}”`}
                  loading="lazy"
                  className="mt-2.5 aspect-photo w-32 rounded-input border border-line object-cover"
                />
              )}
            </div>
          </li>
        )
      })}

      {showChecks &&
        checks.map((e) => (
          <li key={e.id} className="mt-1 rounded-input border border-line bg-fill p-3.5 text-small text-ink2">
            <span className="font-semibold text-ink">Fix photo not accepted</span>
            <span className="num"> · {stamp(e.created_at)}</span>
            <span className="mt-0.5 block">{e.note?.replace(FAILED_PREFIX, '').trim()}</span>
          </li>
        ))}

      {rejected && (
        <li className="mt-1 rounded-input border border-line bg-fill p-3.5 text-small text-ink2">
          This report was closed without work.{' '}
          {[...events].reverse().find((e) => e.status === 'rejected')?.note ?? ''}
        </li>
      )}
    </ol>
  )
}
