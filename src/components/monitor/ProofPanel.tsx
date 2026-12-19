/**
 * The repair check: the damage photo and the repair photo, side by side as a
 * swipe slider, with the grader's verdict under it.
 *
 * Reminders stop ONLY when this passes (contract section 1), so the verdict
 * says what happens next in plain words, and it is announced to screen
 * readers the moment it arrives.
 */

import { SealCheck, XCircle } from '@phosphor-icons/react'
import { motion } from 'framer-motion'

import { BeforeAfter, CompareScan } from '../BeforeAfter'
import type { Verification } from '../../lib/monitoring'
import { cn, dur, ease } from '../../lib/ui'

export interface ProofOutcome {
  verification: Verification | null
  passed: boolean
  /** the damage photo the server compared against */
  before: string | null
  /** the repair photo */
  after: string | null
}

function yesNo(v: boolean | undefined): string {
  return v ? 'Yes' : 'No'
}

/** While the grader compares the photos. */
export function ProofChecking({ before, after }: { before: string | null; after: string | null }) {
  if (before && after) return <CompareScan before={before} after={after} />
  return (
    <p role="status" className="rounded-input bg-fill p-3 text-small text-ink2">
      Comparing the repair photo with the damage photo…
    </p>
  )
}

export function ProofVerdict({ outcome, headingLevel = 'h3' }: { outcome: ProofOutcome; headingLevel?: 'h2' | 'h3' }) {
  const H = headingLevel
  const v = outcome.verification
  const pct = v ? Math.round(Math.max(0, Math.min(1, v.confidence)) * 100) : null

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: dur.slow, ease }}
      className="space-y-3"
    >
      {outcome.before && outcome.after ? (
        <BeforeAfter before={outcome.before} after={outcome.after} beforeLabel="Damage" afterLabel="Repair" />
      ) : outcome.after ? (
        <img
          src={outcome.after}
          alt="The repair photo"
          className="aspect-photo w-full rounded-card border border-line bg-media object-cover"
        />
      ) : null}

      <div
        className={cn(
          'flex items-start gap-3 rounded-card border p-4',
          outcome.passed ? 'border-primary bg-primary-tint' : 'border-danger bg-danger-tint',
        )}
      >
        {outcome.passed ? (
          <SealCheck size={24} weight="fill" className="mt-0.5 shrink-0 text-primary" aria-hidden />
        ) : (
          <XCircle size={24} weight="fill" className="mt-0.5 shrink-0 text-danger" aria-hidden />
        )}
        <div className="min-w-0 flex-1">
          <H className="text-label text-ink">
            {outcome.passed ? 'Repair verified' : 'Repair not verified'}
          </H>
          <p className="mt-0.5 text-small text-ink2">
            {outcome.passed
              ? 'The reminders stop here.'
              : 'The issue stays open, so the reminders carry on.'}
          </p>
          {v ? (
            <>
              <dl className="num mt-3 grid grid-cols-3 gap-2 text-small">
                <div>
                  <dt className="text-tiny text-ink2">Same place</dt>
                  <dd className="font-semibold text-ink">{yesNo(v.same_location)}</dd>
                </div>
                <div>
                  <dt className="text-tiny text-ink2">Repaired</dt>
                  <dd className="font-semibold text-ink">{yesNo(v.repaired)}</dd>
                </div>
                <div>
                  <dt className="text-tiny text-ink2">Confidence</dt>
                  <dd className="font-semibold text-ink">{pct}%</dd>
                </div>
              </dl>
              {v.notes && <p className="mt-3 text-small text-ink">“{v.notes}”</p>}
            </>
          ) : (
            <p className="mt-2 text-small text-ink2">The model could not read the photo this time.</p>
          )}
        </div>
      </div>
    </motion.div>
  )
}
