/**
 * The notification log — the panel the professor actually watches.
 *
 * Newest first, one small card per alert. New entries fade and rise in, which
 * is the whole point: when the sim clock races, reminders land on screen one
 * after another and you can see the system working. Anyone who has asked their
 * phone for less motion gets the same list with no animation at all.
 *
 * Only alerts that have been *sent* belong in a log, but we accept the whole
 * list and filter here so callers can pass `detail.alerts` straight through.
 */

import { BellSimple, ImageSquare } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'framer-motion'

import { EmptyState } from '../bits'
import { SeverityBadge } from './SeverityBadge'
import { ALERT_META, formatSimDuration, simStamp, type MonitorAlert } from '../../lib/monitoring'
import { ease, prefersReducedMotion } from '../../lib/ui'

export function NotificationLog({
  alerts,
  simNow,
  emptyHint,
}: {
  alerts: MonitorAlert[]
  /** the simulated clock, so each entry can say how long ago it fired */
  simNow: Date | null
  emptyHint?: string
}) {
  const sent = [...alerts]
    .filter((a) => a.sent_at && !a.cancelled_at)
    .sort((a, b) => +new Date(b.sent_at as string) - +new Date(a.sent_at as string))

  // Read once per render: the hook-free helper the app already uses.
  const still = prefersReducedMotion()

  if (sent.length === 0) {
    return (
      <EmptyState
        icon={<BellSimple size={30} aria-hidden />}
        title="Nothing sent yet"
        body={
          emptyHint ??
          'Alerts to the area official appear here the moment the simulated clock reaches them.'
        }
      />
    )
  }

  return (
    <ul className="space-y-2.5">
      <AnimatePresence initial={false}>
        {sent.map((alert) => (
          <motion.li
            key={alert.id}
            layout={!still}
            initial={still ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={still ? undefined : { opacity: 0 }}
            transition={{ duration: 0.26, ease }}
            className="card p-3.5"
          >
            <div className="flex items-start gap-3">
              {alert.image_url ? (
                <img
                  src={alert.image_url}
                  alt=""
                  loading="lazy"
                  className="h-14 w-14 shrink-0 rounded-input border border-line object-cover"
                />
              ) : (
                <span
                  className="grid h-14 w-14 shrink-0 place-items-center rounded-input bg-fill text-muted"
                  aria-hidden
                >
                  <ImageSquare size={20} />
                </span>
              )}

              <div className="min-w-0 flex-1">
                <p className="text-label text-ink">{alert.title || ALERT_META[alert.kind].label}</p>
                <p className="mt-0.5 text-small text-ink2">
                  {alert.body || ALERT_META[alert.kind].blurb}
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <SeverityBadge severity={alert.severity} size="sm" />
                  <span className="num text-tiny text-ink2">{simStamp(alert.due_at)}</span>
                </div>

                {/* Measured on the sim clock, because that is the clock the
                    repair window lives on. */}
                {simNow && (
                  <p className="num mt-1 text-tiny text-muted">
                    {formatSimDuration(simNow.getTime() - new Date(alert.due_at).getTime())} ago
                  </p>
                )}
              </div>
            </div>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  )
}
