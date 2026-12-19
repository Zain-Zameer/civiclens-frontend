/**
 * The centrepiece: "May get worse in about 4 to 6 months".
 *
 * Three rules from the contract shape this card:
 *
 * 1. Section 5: the window is computed by OUR code, not by a model. That is
 *    why we can show the working: the base window for this damage on this
 *    asset, times each factor that fired, equals the window.
 * 2. Section 5 again: it must always read as an estimate, never a promised
 *    date. The word "Estimate" sits on the headline itself.
 * 3. Section 4.2: when nothing of known size was in the frame, the sizes are
 *    a guess, and the card says so.
 *
 * The two countdowns name their target ("Next reminder" vs "Window ends"),
 * because they measure different things.
 */

import { CaretDown, ClockCountdown, Info, Ruler } from '@phosphor-icons/react'

import { LoadingGroup, Skeleton } from './ui'
import {
  ALERT_META,
  ASSET_LABEL,
  SEVERITY_META,
  formatSimDuration,
  formatWindow,
  type DamageSeverity,
  type Estimate,
  type Grader,
  type MonitorAlert,
} from '../../lib/monitoring'
import { cn } from '../../lib/ui'
import { SeverityBadge } from './SeverityBadge'
import { WindowBar, windowGeometry } from './WindowBar'

function days(n: number): string {
  return `${n} day${n === 1 ? '' : 's'}`
}

export function EstimateCard({
  estimate,
  severity,
  simNow,
  detectedAt,
  alerts = [],
  grader,
  loading,
  headingId,
}: {
  estimate: Estimate | null
  severity: DamageSeverity | null
  simNow: Date | null
  /** sim time the damage was first seen: the start of the window bar */
  detectedAt: string | null
  /** this monitor's alerts, for the reminder ticks and the next-reminder countdown */
  alerts?: MonitorAlert[]
  /** the grade behind the estimate, for the size caveat and what the grader saw */
  grader?: Grader | null
  loading?: boolean
  headingId?: string
}) {
  if (loading) {
    return (
      <LoadingGroup label="Loading the estimate" className="rounded-lg bg-card space-y-3 p-4">
        <Skeleton className="h-6 w-24 rounded-full" />
        <Skeleton className="h-8 w-4/5" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-3 w-full rounded-full" />
        <Skeleton className="h-4 w-2/3" />
      </LoadingGroup>
    )
  }

  // Before the first grade there is nothing to estimate from. Say so plainly
  // rather than showing an empty card with a zero in it.
  if (!estimate) {
    return (
      <div className="rounded-lg bg-card p-4">
        <p id={headingId} className="text-body font-semibold text-foreground">
          No estimate yet
        </p>
        <p className="mt-1 max-w-prose text-callout text-muted-foreground">
          When damage is found, the grader measures it and our rules turn that into a window: how
          long it may take to get worse. It appears here.
        </p>
      </div>
    )
  }

  const confidencePct = Math.round(Math.max(0, Math.min(1, estimate.confidence)) * 100)
  const now = simNow?.getTime() ?? null
  const geometry = estimate.log_only
    ? null
    : windowGeometry(detectedAt, estimate.window_min_days, estimate.window_max_days, alerts)

  // The countdown that matters to the official: the next reminder still waiting.
  const nextPending = [...alerts]
    .filter((a) => !a.sent_at && !a.cancelled_at)
    .sort((a, b) => +new Date(a.due_at) - +new Date(b.due_at))[0]

  const showCaveat = !!grader && !grader.size_reference_available
  const shownSeverity = severity ?? estimate.severity

  return (
    <div className="rounded-lg bg-card overflow-hidden">
      <div className="p-4">
        {/* ----------------------------------------------- the headline */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border-1.5 border-border-strong px-2.5 py-0.5 text-caption text-foreground">
            <Info size={14} aria-hidden />
            Estimate
          </span>
          <SeverityBadge severity={shownSeverity} size="sm" />
        </div>
        <p id={headingId} className="mt-2 text-title text-foreground">
          May get worse in {formatWindow(estimate).replace(/^about /, '')}
        </p>
        <p className="mt-1 text-callout text-muted-foreground">
          An estimate from what the camera can see, not a promised date.{' '}
          <span className="num whitespace-nowrap">{confidencePct}% confident.</span>
        </p>

        {/* --------------------- the window, or the calm "logged only" note */}
        {estimate.log_only ? (
          <p className="mt-4 flex items-start gap-2 rounded-md bg-muted p-3 text-callout text-muted-foreground">
            <Info size={18} className="mt-0.5 shrink-0" aria-hidden />
            <span>Logged only. A hairline crack like this is watched, not escalated, so no alert goes out.</span>
          </p>
        ) : geometry ? (
          <div className="mt-5">
            <WindowBar geometry={geometry} simNow={simNow} severity={shownSeverity} />

            <dl className="mt-4 space-y-2 text-callout">
              {nextPending && now !== null && (
                <Countdown
                  label={`Next: ${ALERT_META[nextPending.kind].label.toLowerCase()}`}
                  ms={new Date(nextPending.due_at).getTime() - now}
                />
              )}
              {now !== null && <Countdown label="Window ends" ms={geometry.end - now} danger />}
            </dl>
            <p className="mt-2 text-caption text-muted-foreground">Counted on the sim clock.</p>
          </div>
        ) : null}

        {/* ------------------------------------------------- size caveat */}
        {showCaveat && (
          <p className="mt-4 flex items-start gap-2 rounded-md bg-muted p-3 text-callout text-muted-foreground">
            <Ruler size={18} className="mt-0.5 shrink-0" aria-hidden />
            <span>Sizes are a guess: nothing of known size, like a kerb or a coin, was in view.</span>
          </p>
        )}
      </div>

      {/* --------------------------------------------------- the working */}
      <details className="group border-t border-border">
        <summary className="flex min-h-tap cursor-pointer list-none items-center justify-between gap-3 px-4 py-2 text-body font-semibold text-foreground focus-ring [&::-webkit-details-marker]:hidden">
          How we worked this out
          <CaretDown
            size={18}
            className="shrink-0 transition-transform duration-base ease-out group-open:rotate-180"
            aria-hidden
          />
        </summary>
        <div className="space-y-4 px-4 pb-4">
          <div>
            <p className="text-caption text-muted-foreground">Our rules, not the AI:</p>
            <table className="num mt-1.5 w-full text-callout">
              <tbody>
                <tr>
                  <td className="py-1 pr-3 text-muted-foreground">
                    Base for {SEVERITY_META[estimate.severity].label.toLowerCase()} damage on a{' '}
                    {ASSET_LABEL[estimate.asset_type].toLowerCase()}
                  </td>
                  <td className="whitespace-nowrap py-1 text-right text-foreground">
                    {estimate.base_min_days}–{days(estimate.base_max_days)}
                  </td>
                </tr>
                {estimate.factors.map((f) => (
                  <tr key={f.name} className="border-t border-border">
                    <td className="py-1 pr-3 text-muted-foreground">{f.why}</td>
                    <td className="whitespace-nowrap py-1 text-right text-foreground">× {f.multiplier.toFixed(2)}</td>
                  </tr>
                ))}
                <tr className="border-t-1.5 border-foreground">
                  <td className="py-1 pr-3 font-semibold text-foreground">Window (estimate)</td>
                  <td className="whitespace-nowrap py-1 text-right font-semibold text-foreground">
                    {estimate.window_min_days}–{days(estimate.window_max_days)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {estimate.reasons.length > 0 && (
            <div>
              <p className="text-caption text-muted-foreground">The rules that fired:</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-callout text-muted-foreground">
                {estimate.reasons.map((r, i) => (
                  <li key={`${i}-${r.slice(0, 16)}`}>{r}</li>
                ))}
              </ul>
            </div>
          )}

          {grader && grader.reasons.length > 0 && (
            <div>
              <p className="text-caption text-muted-foreground">What the grader saw:</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-callout text-muted-foreground">
                {grader.reasons.map((r, i) => (
                  <li key={`${i}-${r.slice(0, 16)}`}>{r}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </details>
    </div>
  )
}

function Countdown({ label, ms, danger }: { label: string; ms: number; danger?: boolean }) {
  const over = ms <= 0
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="flex items-center gap-1.5 text-muted-foreground">
        <ClockCountdown size={16} className="shrink-0 self-center" aria-hidden />
        {label}
      </dt>
      <dd className={cn('num text-right font-semibold', over && danger ? 'text-destructive' : 'text-foreground')}>
        {over ? (danger ? `Overdue by ${formatSimDuration(-ms)}` : 'Due now') : `in ${formatSimDuration(ms)}`}
      </dd>
    </div>
  )
}
