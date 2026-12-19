/**
 * The reminder schedule, drawn like the complaint timeline (components/
 * Timeline.tsx) so the two screens feel like one app.
 *
 * One row per alert, in the order they come due on the simulated clock. The
 * dot carries the state AND the words repeat it, because a dot alone is no use
 * to anyone reading this at the back of a classroom:
 *
 *   sent       filled civic green with a tick        "Sent"
 *   pending    hollow, waiting for its sim date      "Waiting"
 *   due        danger red, due but not sent yet      "Due now, sending shortly"
 *   cancelled  struck through                        "Cancelled: the repair was verified"
 *
 * Road-marking yellow appears once, on the "now" line.
 */

import { BellRinging, Check } from '@phosphor-icons/react'

import { EmptyState } from './ui'
import { ALERT_META, simStamp, type MonitorAlert } from '../../lib/monitoring'
import { cn } from '../../lib/ui'

type RowState = 'sent' | 'pending' | 'due' | 'cancelled'

function stateOf(alert: MonitorAlert, simNow: Date | null): RowState {
  if (alert.cancelled_at) return 'cancelled'
  if (alert.sent_at) return 'sent'
  if (simNow && new Date(alert.due_at).getTime() <= simNow.getTime()) return 'due'
  return 'pending'
}

const STATE_WORD: Record<RowState, string> = {
  sent: 'Sent',
  pending: 'Waiting',
  due: 'Due now, sending shortly',
  cancelled: 'Cancelled: the repair was verified',
}

export function ReminderTimeline({
  alerts,
  simNow,
  headingLevel = 'h3',
}: {
  alerts: MonitorAlert[]
  simNow: Date | null
  headingLevel?: 'h2' | 'h3'
}) {
  if (alerts.length === 0) {
    return (
      <EmptyState
        as={headingLevel}
        icon={<BellRinging size={30} aria-hidden />}
        title="No reminders scheduled"
        body="When damage is graded, the first alert and the reminders after it are planned here."
      />
    )
  }

  const rows = [...alerts].sort((a, b) => +new Date(a.due_at) - +new Date(b.due_at))

  // Where the "now" line goes: before the first alert still in the future.
  const nowIndex = simNow ? rows.findIndex((a) => new Date(a.due_at).getTime() > simNow.getTime()) : -1

  return (
    <ol className="rounded-lg bg-card p-5">
      {rows.map((alert, i) => {
        const state = stateOf(alert, simNow)
        const last = i === rows.length - 1 && nowIndex !== -1

        return (
          <li key={alert.id}>
            {i === nowIndex && simNow && <NowLine simNow={simNow} />}

            <div className="relative flex gap-3 pb-5">
              {!last && (
                <span
                  aria-hidden
                  className={cn(
                    'absolute bottom-0 left-3 top-7 -ml-px w-0.5 transition-colors duration-base ease-out',
                    state === 'sent' ? 'bg-primary' : 'bg-border',
                  )}
                />
              )}

              <span
                aria-hidden
                className={cn(
                  'relative z-raised mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors duration-base ease-out',
                  state === 'sent' && 'border-foreground bg-primary text-primary-foreground',
                  state === 'pending' && 'border-border-strong bg-card',
                  state === 'due' && 'border-destructive bg-destructive text-destructive-foreground',
                  state === 'cancelled' && 'border-border-strong bg-muted',
                )}
              >
                {state === 'sent' && <Check size={13} weight="bold" />}
                {state === 'due' && <span className="size-2 rounded-full bg-destructive-foreground" />}
              </span>

              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    'text-body font-semibold',
                    state === 'cancelled' ? 'text-muted-foreground line-through' : 'text-foreground',
                  )}
                >
                  {ALERT_META[alert.kind].label}
                </p>
                <p className={cn('num mt-0.5 text-callout', state === 'due' ? 'text-destructive' : 'text-muted-foreground')}>
                  {simStamp(alert.due_at)}
                </p>
                <p className="mt-0.5 text-caption text-muted-foreground">{STATE_WORD[state]}</p>
              </div>
            </div>
          </li>
        )
      })}

      {/* every alert is already behind us, so "now" belongs at the end */}
      {simNow && nowIndex === -1 && (
        <li>
          <NowLine simNow={simNow} />
        </li>
      )}
    </ol>
  )
}

function NowLine({ simNow }: { simNow: Date }) {
  return (
    <div className="relative mb-5 flex items-center gap-3">
      <span
        aria-hidden
        className="relative z-raised grid size-6 shrink-0 place-items-center rounded-full border-2 border-foreground bg-card"
      >
        <span className="size-2.5 rounded-full bg-accent" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="num text-caption font-semibold text-foreground">Now: {simStamp(simNow.toISOString())}</p>
        <div aria-hidden className="mt-1 border-t-2 border-dashed border-accent" />
      </div>
    </div>
  )
}
