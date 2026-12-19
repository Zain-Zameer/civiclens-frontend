/**
 * Demo mode's sample strip: the bundled photos, in the order you would show
 * them in class.
 *
 *   1-5  damage photos, mildest expected grade first
 *   6    the "before" photo of the repair pair (graded like any damage photo)
 *   7-8  two repair proofs: one that should pass, one that should fail
 *
 * The file names in samples.json do not always match what the grader says
 * ("medium-crack" grades severe), so the strip never shows them. It labels
 * each photo from `expected_severity` and `role` instead, and calls the grade
 * "expected" because the model, not the file, has the last word.
 */

import { CircleNotch, SealCheck } from '@phosphor-icons/react'

import { ErrorState } from './ui'
import { SEVERITY_META, type DamageSeverity, type MonitorSample } from '../../lib/monitoring'
import { cn, haptic } from '../../lib/ui'
import { SeverityBadge } from './SeverityBadge'

const RANK: Record<DamageSeverity, number> = { minor: 0, medium: 1, severe: 2, dangerous: 3 }
const ROLE_ORDER: Record<MonitorSample['role'], number> = { damage: 0, before: 1, after: 2 }

export interface DemoSample extends MonitorSample {
  /** 1-based position in the guided demo */
  step: number
  /** what the strip prints, derived from role + expected grade */
  label: string
  /** one sentence for screen readers and the caption under the strip */
  description: string
}

/** "Proof: same spot" from "Repaired (same spot)"; falls back to the name. */
function proofLabel(name: string): string {
  const inner = name.match(/\(([^)]+)\)/)?.[1]
  return inner ? `Proof: ${inner}` : `Proof: ${name}`
}

/** Sorts the samples into the guided order and gives each an honest label. */
export function orderSamples(samples: MonitorSample[]): DemoSample[] {
  return [...samples]
    .sort((a, b) => {
      const role = ROLE_ORDER[a.role] - ROLE_ORDER[b.role]
      if (role !== 0) return role
      const ra = a.expected_severity ? RANK[a.expected_severity] : 9
      const rb = b.expected_severity ? RANK[b.expected_severity] : 9
      return ra - rb
    })
    .map((s, i) => {
      const expected = s.expected_severity ? SEVERITY_META[s.expected_severity].label : null
      const label =
        s.role === 'after'
          ? proofLabel(s.name)
          : s.role === 'before'
            ? 'Before repair'
            : `${expected ?? 'Damage'} expected`
      const description =
        s.role === 'after'
          ? `Repair proof photo. ${s.note ?? ''}`.trim()
          : `${s.role === 'before' ? 'Before-repair photo' : 'Damage photo'}${
              expected ? `, expected damage severity ${expected}` : ''
            }. ${s.note ?? ''}`.trim()
      return { ...s, step: i + 1, label, description }
    })
}

function Thumb({
  sample,
  busy,
  current,
  disabled,
  onPick,
}: {
  sample: DemoSample
  busy: boolean
  current: boolean
  disabled: boolean
  onPick: () => void
}) {
  return (
    <li className="w-36 shrink-0 snap-start">
      <button
        type="button"
        disabled={disabled}
        aria-busy={busy || undefined}
        aria-label={`Sample ${sample.step}: ${sample.label}${current ? ', showing in the feed' : ''}`}
        aria-describedby={`sample-${sample.id}-d`}
        onClick={() => {
          haptic(10)
          onPick()
        }}
        className="block w-full rounded-sm text-left outline-none press focus-ring-media disabled:cursor-not-allowed"
      >
        <span
          className={cn(
            'relative block aspect-photo w-full overflow-hidden rounded-sm bg-on-media/10',
            current && 'ring-2 ring-accent ring-offset-2 ring-offset-media',
          )}
        >
          <img src={sample.url} alt="" loading="lazy" className="size-full object-cover" draggable={false} />
          <span
            aria-hidden
            className="num absolute left-1 top-1 grid size-6 place-items-center rounded-full bg-media/80 text-caption text-on-media"
          >
            {sample.step}
          </span>
          {busy && (
            <span className="absolute inset-0 grid place-items-center bg-media/70">
              <CircleNotch size={22} className="animate-spin text-on-media" aria-hidden />
            </span>
          )}
        </span>
        <span className="mt-1.5 flex min-h-tap flex-col items-start gap-1">
          {sample.role === 'damage' && sample.expected_severity ? (
            <SeverityBadge severity={sample.expected_severity} size="sm" />
          ) : sample.role === 'after' ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-on-media px-2.5 py-1 text-caption text-media">
              <SealCheck size={14} weight="fill" aria-hidden />
              Proof
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full border-1.5 border-on-media/60 px-2.5 py-0.5 text-caption text-on-media">
              Before
            </span>
          )}
          <span className="text-caption font-normal text-on-media/80">
            {sample.role === 'damage' ? 'expected grade' : sample.label.replace(/^Proof: /, '')}
          </span>
        </span>
      </button>
      <span id={`sample-${sample.id}-d`} className="sr-only">
        {sample.description}
      </span>
    </li>
  )
}

export function SampleStrip({
  samples,
  loading,
  error,
  onRetry,
  onPick,
  busyId,
  currentId,
  disabled,
}: {
  samples: DemoSample[]
  loading: boolean
  error: boolean
  onRetry: () => void
  /** grade a damage/before photo, or run a proof photo through the check */
  onPick: (sample: DemoSample) => void
  /** the sample being sent right now */
  busyId: string | null
  /** the sample on screen in the feed */
  currentId: string | null
  disabled: boolean
}) {
  const damage = samples.filter((s) => s.role !== 'after')
  const proofs = samples.filter((s) => s.role === 'after')
  const current = samples.find((s) => s.id === currentId) ?? null

  return (
    <section aria-labelledby="samples-title" className="border-b border-on-media/15 pb-4 pt-4">
      <div className="px-screen">
        <h2 id="samples-title" className="text-body font-semibold text-on-media">
          Demo samples
        </h2>
        <p className="mt-0.5 text-caption text-on-media/70">
          Tap in order: damage first, then the repair pair.
        </p>
      </div>

      {loading ? (
        <div role="status" className="mt-3 flex gap-3 overflow-hidden px-screen">
          <span className="sr-only">Loading the sample photos…</span>
          {[0, 1, 2, 3].map((i) => (
            <span key={i} aria-hidden className="block aspect-photo w-36 shrink-0 rounded-sm bg-on-media/10" />
          ))}
        </div>
      ) : error ? (
        <div className="mt-3 px-screen">
          <ErrorState
            compact
            title="Couldn't load the sample photos"
            body="Check the server is running, then try again."
            onRetry={onRetry}
          />
        </div>
      ) : samples.length === 0 ? (
        <p className="mt-3 px-screen text-callout text-on-media/80">
          The server has no sample photos bundled. Live camera mode still works.
        </p>
      ) : (
        <div className="mt-3 flex snap-x gap-3 overflow-x-auto px-screen pb-1 no-scrollbar">
          <ul aria-label="Damage photos" className="flex gap-3">
            {damage.map((s) => (
              <Thumb
                key={s.id}
                sample={s}
                busy={busyId === s.id}
                current={currentId === s.id}
                disabled={disabled}
                onPick={() => onPick(s)}
              />
            ))}
          </ul>
          {proofs.length > 0 && (
            <>
              <span aria-hidden className="mx-1 w-px shrink-0 self-stretch bg-on-media/20" />
              <ul aria-label="Repair proof photos" className="flex gap-3">
                {proofs.map((s) => (
                  <Thumb
                    key={s.id}
                    sample={s}
                    busy={busyId === s.id}
                    current={currentId === s.id}
                    disabled={disabled}
                    onPick={() => onPick(s)}
                  />
                ))}
              </ul>
            </>
          )}
        </div>
      )}

      {current && (
        <p className="mt-2 max-w-prose px-screen text-caption text-on-media/80" aria-hidden>
          <span className="font-semibold text-on-media">Sample {current.step}.</span>{' '}
          {current.note}
        </p>
      )}
    </section>
  )
}
