import { Check } from '@phosphor-icons/react'
import { motion } from 'framer-motion'

import { STATUS_META, TIMELINE, cn, ease, stamp } from '../lib/ui'
import type { Status, StatusEvent } from '../lib/types'

const FAILED_PREFIX = /^AI verification failed\s*[—-]\s*/

function isFailedCheck(e: StatusEvent) {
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
    <ol>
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
              <span className="absolute left-[11px] top-7 h-[calc(100%-1.25rem)] w-[2px] bg-line">
                <motion.span
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: i < current ? 1 : 0 }}
                  transition={{ delay: 0.08 + i * 0.07, duration: 0.3, ease }}
                  className="block h-full w-full origin-top bg-primary"
                />
              </span>
            )}

            <motion.span
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.04 + i * 0.06, duration: 0.24, ease }}
              className={cn(
                'relative z-10 mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2',
                reached ? 'border-primary bg-primary text-white' : 'border-line bg-surface',
                active && 'animate-pulsedot',
              )}
              aria-hidden
            >
              {done && <Check size={13} weight="bold" />}
              {active && <span className="h-2 w-2 rounded-full bg-white" />}
            </motion.span>

            <div className="min-w-0 flex-1">
              <p className={cn('text-body font-semibold', reached ? 'text-ink' : 'text-muted')}>
                {meta.label}
                {reached && event?.created_at && (
                  <span className="num font-normal text-ink2"> — {stamp(event.created_at)}</span>
                )}
              </p>
              <p className={cn('mt-0.5 text-small', reached ? 'text-ink2' : 'text-muted')}>
                {(reached && event?.note) || meta.blurb}
              </p>
              {reached && event?.image_url && (
                <img
                  src={event.image_url}
                  alt=""
                  loading="lazy"
                  className="mt-2.5 h-24 w-32 rounded-input border border-line object-cover"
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
            <span className="num"> — {stamp(e.created_at)}</span>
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
