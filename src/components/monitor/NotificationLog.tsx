/**
 * The notification log: every alert that has actually been SENT to the area
 * official, newest first.
 *
 * Two densities:
 *  - `compact` on the watch screen: one line per alert (kind icon, title, sim
 *    time), the latest few only, right under the console.
 *  - full on the dashboard: photo, body, severity and how long ago.
 *
 * New entries slide in from the top in 200 ms, which is the point: when the
 * sim clock races, reminders land one after another and you can see the
 * system working. Reduced motion keeps the fade and drops the slide.
 *
 * Callers pass the whole alert list; only sent, uncancelled ones are shown.
 */

import {
  BellSimple,
  Eye,
  HourglassLow,
  HourglassMedium,
  ImageSquare,
  SealCheck,
  Siren,
  XCircle,
  type Icon,
} from '@phosphor-icons/react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'

import { EmptyState } from './ui'
import { ALERT_META, formatSimDuration, simStamp, type AlertKind, type MonitorAlert } from '../../lib/monitoring'
import { cn, dur, ease } from '../../lib/ui'
import { SeverityBadge } from './SeverityBadge'

export const ALERT_ICON: Record<AlertKind, Icon> = {
  detected: Eye,
  reminder_50: HourglassMedium,
  reminder_85: HourglassLow,
  overdue: Siren,
  verification_failed: XCircle,
  repaired: SealCheck,
}

/** Overdue and failed checks are the alerts worth interrupting for. */
export function isUrgent(alert: MonitorAlert): boolean {
  return alert.kind === 'overdue' || alert.kind === 'verification_failed' || alert.severity === 'dangerous'
}

export function sentAlerts(alerts: MonitorAlert[]): MonitorAlert[] {
  return [...alerts]
    .filter((a) => a.sent_at && !a.cancelled_at)
    .sort((a, b) => +new Date(b.due_at) - +new Date(a.due_at))
}

function KindIcon({ alert }: { alert: MonitorAlert }) {
  const Ico = ALERT_ICON[alert.kind]
  const urgent = isUrgent(alert)
  const good = alert.kind === 'repaired'
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-9 shrink-0 place-items-center rounded-full',
        urgent ? 'bg-severity-dangerous-tint text-destructive' : good ? 'bg-muted text-foreground' : 'bg-muted text-foreground',
      )}
    >
      <Ico size={20} weight={urgent ? 'fill' : 'regular'} />
    </span>
  )
}

export function NotificationLog({
  alerts,
  simNow,
  emptyHint,
  compact,
  limit,
  headingLevel = 'h3',
}: {
  alerts: MonitorAlert[]
  /** the simulated clock, so each entry can say how long ago it fired */
  simNow: Date | null
  emptyHint?: string
  compact?: boolean
  /** show only the newest N */
  limit?: number
  headingLevel?: 'h2' | 'h3'
}) {
  const reduce = useReducedMotion()
  const all = sentAlerts(alerts)
  const sent = limit ? all.slice(0, limit) : all

  if (sent.length === 0) {
    return compact ? (
      <div className="flex items-start gap-3 rounded-lg border border-dashed border-border-strong p-4">
        <BellSimple size={22} className="mt-0.5 shrink-0 text-muted-foreground" aria-hidden />
        <p className="text-callout text-muted-foreground">
          {emptyHint ?? 'No alerts sent yet. They appear here the moment the demo clock reaches them.'}
        </p>
      </div>
    ) : (
      <EmptyState
        as={headingLevel}
        icon={<BellSimple size={30} aria-hidden />}
        title="Nothing sent yet"
        body={emptyHint ?? 'Alerts to the area official appear here the moment the demo clock reaches them.'}
      />
    )
  }

  const enter = reduce ? { opacity: 0 } : { opacity: 0, y: -8 }

  return (
    <ul className={compact ? 'divide-y divide-border rounded-lg border border-border bg-card' : 'space-y-3'}>
      <AnimatePresence initial={false}>
        {sent.map((alert) => (
          <motion.li
            key={alert.id}
            layout={reduce ? false : 'position'}
            initial={enter}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: dur.fast } }}
            transition={{ duration: dur.base, ease }}
            className={compact ? 'flex min-h-tap items-center gap-3 px-4 py-2.5' : 'rounded-lg bg-card p-4'}
          >
            {compact ? (
              <>
                <KindIcon alert={alert} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body font-semibold text-foreground">{alert.title || ALERT_META[alert.kind].label}</p>
                  <p className="num text-caption text-muted-foreground">{simStamp(alert.due_at)}</p>
                </div>
                {alert.severity && <SeverityBadge severity={alert.severity} size="sm" />}
              </>
            ) : (
              <div className="flex items-start gap-3">
                {alert.image_url ? (
                  <img
                    src={alert.image_url}
                    alt={`Photo sent with this alert`}
                    loading="lazy"
                    className="size-14 shrink-0 rounded-md border border-border bg-media object-cover"
                  />
                ) : (
                  <span
                    className="grid size-14 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground"
                    aria-hidden
                  >
                    <ImageSquare size={20} />
                  </span>
                )}

                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-body font-semibold text-foreground">
                    {(() => {
                      const Ico = ALERT_ICON[alert.kind]
                      return (
                        <Ico
                          size={16}
                          weight={isUrgent(alert) ? 'fill' : 'regular'}
                          className={cn('shrink-0', isUrgent(alert) ? 'text-destructive' : 'text-muted-foreground')}
                          aria-hidden
                        />
                      )
                    })()}
                    <span className="min-w-0">{alert.title || ALERT_META[alert.kind].label}</span>
                  </p>
                  <p className="mt-0.5 text-callout text-muted-foreground">{alert.body || ALERT_META[alert.kind].blurb}</p>

                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                    {alert.severity && <SeverityBadge severity={alert.severity} size="sm" />}
                    <span className="num text-caption text-muted-foreground">{simStamp(alert.due_at)}</span>
                    {/* Measured on the sim clock, because that is the clock the
                        repair window lives on. */}
                    {simNow && (
                      <span className="num text-caption text-muted-foreground">
                        · {formatSimDuration(simNow.getTime() - new Date(alert.due_at).getTime())} ago
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  )
}
