/**
 * The centrepiece: "this will probably need fixing in about 4 to 6 months".
 *
 * Two rules shape this card, both from the contract:
 *
 * 1. Section 5 — the window is computed by OUR code, not by a model. That is
 *    why we can list the reasons underneath: every one of them is a rule that
 *    fired, not a sentence a model invented.
 * 2. Section 5 again — it must always read as an estimate, never a promised
 *    date. Hence the small "Estimate" label above the headline and the plain
 *    caveat under it.
 */

import { CaretRight, Clock as ClockIcon, Info } from '@phosphor-icons/react'

import { Skeleton } from '../bits'
import {
  SEVERITY_META,
  formatWindow,
  simCountdown,
  type DamageSeverity,
  type Estimate,
} from '../../lib/monitoring'
import { cn } from '../../lib/ui'

export function EstimateCard({
  estimate,
  severity,
  simNow,
  dueAt,
  loading,
}: {
  estimate: Estimate | null
  severity: DamageSeverity | null
  simNow: Date | null
  /** the sim deadline to count down to, usually the next pending alert */
  dueAt?: string | null
  loading?: boolean
}) {
  if (loading) {
    return (
      <div className="card space-y-3 p-4">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-9 w-3/4" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-2.5 w-full rounded-full" />
        <Skeleton className="h-3.5 w-5/6" />
        <Skeleton className="h-3.5 w-2/3" />
      </div>
    )
  }

  // Before the first grade there is nothing to estimate from. Say so plainly
  // rather than showing an empty card with a zero in it.
  if (!estimate) {
    return (
      <div className="card p-4">
        <p className="text-tiny font-semibold uppercase tracking-wide text-ink2">Estimate</p>
        <p className="mt-1 text-lede text-ink">Nothing to estimate yet</p>
        <p className="mt-1.5 text-tiny text-ink2">
          Once the camera finds damage, the grader measures it and a repair window appears here.
        </p>
      </div>
    )
  }

  const confidencePct = Math.round(Math.max(0, Math.min(1, estimate.confidence)) * 100)
  const countdown = simCountdown(dueAt, simNow)
  const accent = severity ? `rgb(var(${SEVERITY_META[severity].varName}))` : undefined

  return (
    <div className="card overflow-hidden">
      <div className="p-4">
        {/* ----------------------------------------------- the headline */}
        <p className="text-tiny font-semibold uppercase tracking-wide text-ink2">Estimate</p>
        <p className="mt-0.5 text-title text-ink" style={accent ? { color: accent } : undefined}>
          {formatWindow(estimate)}
        </p>
        <p className="mt-1.5 text-tiny text-ink2">
          An estimate from what the camera can see, not a promised date.
        </p>

        {/* --------------------------------------------- how sure we are */}
        <div className="mt-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-label text-ink">How sure we are</span>
            <span className="num text-label text-ink2">{confidencePct}% confident</span>
          </div>
          <div
            className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-fill"
            role="img"
            aria-label={`${confidencePct} percent confident`}
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
              style={{ width: `${confidencePct}%` }}
            />
          </div>
        </div>

        {/* ------------------------------------- countdown, or the calm note */}
        {estimate.log_only ? (
          <p className="mt-4 flex items-start gap-2 rounded-input bg-fill p-3 text-small text-ink2">
            <Info size={18} className="mt-0.5 shrink-0 text-ink2" aria-hidden />
            <span>Logged only — a hairline crack like this is watched, not escalated.</span>
          </p>
        ) : dueAt ? (
          <p
            className={cn(
              'mt-4 flex items-center gap-2 rounded-input bg-fill p-3 text-small',
              countdown.overdue ? 'text-danger' : 'text-ink2',
            )}
          >
            <ClockIcon
              size={18}
              weight={countdown.overdue ? 'fill' : 'regular'}
              className="shrink-0"
              aria-hidden
            />
            <span>
              <span className="font-semibold">{countdown.text}</span>
              <span> on the demo clock</span>
            </span>
          </p>
        ) : null}
      </div>

      {/* ------------------------------------------------- why we say that */}
      {estimate.reasons.length > 0 && (
        <div className="border-t border-line bg-surface px-4 py-3.5">
          <p className="mb-2 text-tiny font-semibold uppercase tracking-wide text-ink2">
            Why we say that
          </p>
          <ul className="space-y-2">
            {estimate.reasons.map((reason, i) => (
              <li key={`${i}-${reason.slice(0, 16)}`} className="flex items-start gap-2">
                <CaretRight
                  size={14}
                  weight="bold"
                  className="mt-1 shrink-0 text-primary"
                  aria-hidden
                />
                <span className="text-small text-ink2">{reason}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
