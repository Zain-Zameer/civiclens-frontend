/**
 * The reminder schedule, drawn like the complaint timeline the app already has
 * (see components/Timeline.tsx) so the two screens feel like one app.
 *
 * One row per alert, in the order they come due on the simulated clock. The
 * dot carries the state and the words repeat it, because a dot alone is no use
 * to anyone reading this at the back of a classroom:
 *
 *   sent      filled civic green with a tick
 *   pending   hollow, waiting for its sim date
 *   overdue   danger red — due on the sim clock, still not sent
 *   cancelled muted and struck through — the repair was verified first
 *
 * Road-marking yellow appears exactly once, on the "now" line, and nowhere
 * else. That is the house rule for yellow.
 */

import { BellRinging, Check } from '@phosphor-icons/react'
import { motion } from 'framer-motion'

import { EmptyState } from '../bits'
import { ALERT_META, simStamp, type MonitorAlert } from '../../lib/monitoring'
import { cn, ease } from '../../lib/ui'

type RowState = 'sent' | 'pending' | 'overdue' | 'cancelled'

function stateOf(alert: MonitorAlert, simNow: Date | null): RowState {
  if (alert.cancelled_at) return 'cancelled'
  if (alert.sent_at) return 'sent'
  if (simNow && new Date(alert.due_at).getTime() <= simNow.getTime()) return 'overdue'
  return 'pending'
}

const STATE_WORD: Record<RowState, string> = {
  sent: 'Sent',
  pending: 'Waiting',
  overdue: 'Due now, not sent yet',
  cancelled: 'Cancelled — the repair was verified',
}

export function ReminderTimeline({
  alerts,
  simNow,
}: {
  alerts: MonitorAlert[]
  simNow: Date | null
}) {
  if (alerts.length === 0) {
    return (
      <EmptyState
        icon={<BellRinging size={30} aria-hidden />}
        title="No reminders scheduled"
        body="When damage is graded, the first alert and the two reminders after it are scheduled here."
      />
    )
  }

  const rows = [...alerts].sort((a, b) => +new Date(a.due_at) - +new Date(b.due_at))

  // Where the "now" line goes: before the first reminder still in the future.
  const nowIndex = simNow
    ? rows.findIndex((a) => new Date(a.due_at).getTime() > simNow.getTime())
    : -1

  return (
    <ol>
      {rows.map((alert, i) => {
        const state = stateOf(alert, simNow)
        const meta = ALERT_META[alert.kind]
        const last = i === rows.length - 1
        const showNowBefore = i === nowIndex

        return (
          <li key={alert.id}>
            {/* the only yellow on this screen: where the sim clock stands */}
            {showNowBefore && simNow && <NowLine simNow={simNow} />}

            <div className="relative flex gap-3.5 pb-5">
              {!last && (
                <span className="absolute left-[11px] top-7 h-[calc(100%-1.25rem)] w-[2px] bg-line">
                  <motion.span
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: state === 'sent' ? 1 : 0 }}
                    transition={{ delay: 0.08 + i * 0.06, duration: 0.3, ease }}
                    className="block h-full w-full origin-top bg-primary"
                  />
                </span>
              )}

              <motion.span
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.04 + i * 0.05, duration: 0.24, ease }}
                className={cn(
                  'relative z-10 mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2',
                  state === 'sent' && 'border-primary bg-primary text-white',
                  state === 'pending' && 'border-line bg-surface',
                  state === 'overdue' && 'border-danger bg-danger text-white animate-pulsedot',
                  state === 'cancelled' && 'border-line2 bg-fill',
                )}
                aria-hidden
              >
                {state === 'sent' && <Check size={13} weight="bold" />}
                {state === 'overdue' && <span className="h-2 w-2 rounded-full bg-white" />}
              </motion.span>

              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    'text-body font-semibold',
                    state === 'cancelled' ? 'text-muted line-through' : 'text-ink',
                  )}
                >
                  {meta.label}
                </p>
                <p
                  className={cn(
                    'num mt-0.5 text-small',
                    state === 'overdue' ? 'text-danger' : 'text-ink2',
                  )}
                >
                  {simStamp(alert.due_at)}
                </p>
                <p
                  className={cn(
                    'mt-0.5 text-tiny',
                    state === 'cancelled' ? 'text-muted' : 'text-ink2',
                  )}
                >
                  {STATE_WORD[state]}
                </p>
              </div>
            </div>
          </li>
        )
      })}

      {/* every reminder is already behind us, so "now" belongs at the end */}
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
    <div className="relative mb-5 flex items-center gap-3.5">
      <span
        className="relative z-10 h-6 w-6 shrink-0 rounded-full border-2 border-yellow bg-surface"
        aria-hidden
      >
        <span className="absolute inset-[5px] rounded-full bg-yellow" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="num text-tiny font-semibold text-ink2">
          Now — {simStamp(simNow.toISOString())}
        </p>
        <div className="mt-1 border-t-2 border-dashed border-yellow" />
      </div>
    </div>
  )
}
