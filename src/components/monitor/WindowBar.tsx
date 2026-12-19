/**
 * The repair window as a bar, on the SIM clock:
 *
 *   found ─────────────── 50% ──────── 85% ──── due
 *   [■■■■■■■■■■■■|now                          ]
 *                  ░░░░░░ earliest .. latest ░░
 *
 * The tick positions come from the alerts the server actually scheduled
 * (reminder_50, reminder_85, the first overdue). If none exist yet, they fall
 * back to the same fractions the rules engine uses, so the bar never lies
 * about when a nudge will go out.
 */

import { ALERT_META, simStamp, type AlertKind, type DamageSeverity, type MonitorAlert } from '../../lib/monitoring'
import { cn } from '../../lib/ui'
import { damageClasses } from './SeverityBadge'

const DAY = 86_400_000

export interface WindowGeometry {
  start: number
  end: number
  earliest: number
  ticks: { kind: AlertKind; at: number; label: string }[]
}

export function windowGeometry(
  detectedAt: string | null | undefined,
  minDays: number,
  maxDays: number,
  alerts: MonitorAlert[],
): WindowGeometry | null {
  if (!detectedAt) return null
  const start = new Date(detectedAt).getTime()
  if (!Number.isFinite(start) || maxDays <= 0) return null
  const end = start + maxDays * DAY

  const live = alerts.filter((a) => !a.cancelled_at)
  const first = (kind: AlertKind) =>
    live
      .filter((a) => a.kind === kind)
      .map((a) => new Date(a.due_at).getTime())
      .sort((a, b) => a - b)[0]

  return {
    start,
    end,
    earliest: start + Math.min(minDays, maxDays) * DAY,
    ticks: [
      { kind: 'reminder_50', at: first('reminder_50') ?? start + 0.5 * maxDays * DAY, label: '50%' },
      { kind: 'reminder_85', at: first('reminder_85') ?? start + 0.85 * maxDays * DAY, label: '85%' },
      { kind: 'overdue', at: first('overdue') ?? end, label: 'Due' },
    ],
  }
}

function pct(g: WindowGeometry, t: number): number {
  const span = g.end - g.start
  if (span <= 0) return 0
  return Math.max(0, Math.min(100, ((t - g.start) / span) * 100))
}

export function WindowBar({
  geometry,
  simNow,
  severity,
}: {
  geometry: WindowGeometry
  simNow: Date | null
  severity: DamageSeverity | null
}) {
  const now = simNow?.getTime() ?? geometry.start
  const nowPct = pct(geometry, now)
  const earliestPct = pct(geometry, geometry.earliest)
  const fill = severity ? damageClasses(severity).solidBg : 'bg-muted-foreground'
  const over = now > geometry.end

  const summary = [
    `Repair window, on the demo clock. Found ${simStamp(new Date(geometry.start).toISOString())}.`,
    ...geometry.ticks.map(
      (t) => `${ALERT_META[t.kind].label} ${simStamp(new Date(t.at).toISOString())}.`,
    ),
    over ? 'The window has run out.' : `Now ${Math.round(nowPct)} percent of the way through.`,
  ].join(' ')

  return (
    <div role="img" aria-label={summary}>
      <div className="relative h-3 w-full rounded-full bg-muted">
        {/* earliest .. latest: the stretch where it could plausibly need fixing */}
        <span
          aria-hidden
          className="absolute inset-y-0 right-0 rounded-r-full bg-foreground/10"
          style={{ left: `${earliestPct}%` }}
        />
        {/* time already gone */}
        <span
          aria-hidden
          className={cn('absolute inset-y-0 left-0 rounded-full transition-all duration-slow ease-out', fill)}
          style={{ width: `${nowPct}%` }}
        />
        {/* the reminder ticks */}
        {geometry.ticks.map((t) => (
          <span
            key={t.kind}
            aria-hidden
            className={cn(
              'absolute -top-1 -bottom-1 -ml-px w-0.5 rounded-full',
              now >= t.at ? 'bg-foreground' : 'bg-border-strong',
            )}
            style={{ left: `${pct(geometry, t.at)}%` }}
          />
        ))}
        {/* now: the one spot of yellow, ringed in ink so it never relies on colour */}
        <span
          aria-hidden
          className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-foreground bg-accent transition-all duration-slow ease-out"
          style={{ left: `${nowPct}%` }}
        />
      </div>

      <div aria-hidden className="relative mt-2 h-4 text-caption text-muted-foreground">
        <span className="absolute left-0">Found</span>
        {geometry.ticks.map((t) => {
          const p = pct(geometry, t.at)
          return (
            <span
              key={t.kind}
              className={cn('absolute whitespace-nowrap', p >= 99 ? '-translate-x-full' : '-translate-x-1/2')}
              style={{ left: `${p}%` }}
            >
              {t.label}
            </span>
          )
        })}
      </div>
    </div>
  )
}
