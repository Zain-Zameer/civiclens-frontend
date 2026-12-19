/**
 * The damage grade as one readable pill.
 *
 * Colour alone never carries meaning here: the word ("Medium", "Dangerous") is
 * always printed, and a full sentence is read out to screen readers. That also
 * keeps it honest on a projector, where the severity colours wash out.
 *
 * Note this is the NEW four-word damage scale, not the old 1-5 complaint
 * scale — see contract section 2.
 */

import { SEVERITY_META, type DamageSeverity } from '../../lib/monitoring'
import { cn } from '../../lib/ui'

export function SeverityBadge({
  severity,
  size = 'md',
  className,
}: {
  severity: DamageSeverity | null
  size?: 'sm' | 'md'
  className?: string
}) {
  const pad = size === 'sm' ? 'px-2.5 py-1 text-tiny' : 'px-3.5 py-1.5 text-label'

  // Nothing graded yet, or the grader saw no damage: a quiet grey pill, so the
  // screen never looks broken while the camera is still just watching.
  if (!severity) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full bg-fill font-semibold text-ink2',
          pad,
          className,
        )}
      >
        <span className="h-2 w-2 rounded-full bg-muted" aria-hidden />
        No damage seen
        <span className="sr-only">
          — the camera has not found anything that needs grading yet.
        </span>
      </span>
    )
  }

  const meta = SEVERITY_META[severity]

  return (
    <span
      className={cn('inline-flex items-center gap-1.5 rounded-full font-semibold text-white', pad, className)}
      style={{ background: `rgb(var(${meta.varName}))` }}
    >
      <span className="h-2 w-2 rounded-full bg-white/80" aria-hidden />
      {meta.label}
      <span className="sr-only">damage. {meta.blurb}</span>
    </span>
  )
}
