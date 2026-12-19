/**
 * Severity, always as colour + icon + word (DESIGN.md, Colors).
 *
 * Two unrelated scales live here, and they are never mixed (contract §2):
 *  - DAMAGE severity: minor | medium | severe | dangerous (CCTV / monitoring)
 *  - COMPLAINT severity: 1..5 (citizen reports and the official queue)
 *
 * The icon shape climbs circle -> triangle -> octagon (a stop sign), so the
 * scale still reads in greyscale and for colour-blind users.
 */
import { Info, Warning, WarningCircle, WarningOctagon, type Icon } from '@phosphor-icons/react'
import { motion } from 'framer-motion'

import { SEVERITY_META, type DamageSeverity } from '../lib/monitoring'
import { SEVERITY, cn, dur, ease, sevLevel, type SeverityShape } from '../lib/ui'

const SHAPE_ICON: Record<SeverityShape, Icon> = {
  info: Info,
  circle: WarningCircle,
  triangle: Warning,
  octagon: WarningOctagon,
}

const DAMAGE_SHAPE: Record<DamageSeverity, SeverityShape> = {
  minor: 'info',
  medium: 'circle',
  severe: 'triangle',
  dangerous: 'octagon',
}

/** Tailwind class sets per damage level (target.md §9: tint + ink + icon +
 *  word). Written out in full so Tailwind sees them. */
const DAMAGE_CLASS: Record<DamageSeverity, { badge: string; solidText: string; solidBg: string }> = {
  minor: { badge: 'bg-severity-minor-tint text-severity-minor', solidText: 'text-severity-minor', solidBg: 'bg-severity-minor' },
  medium: { badge: 'bg-severity-medium-tint text-severity-medium', solidText: 'text-severity-medium', solidBg: 'bg-severity-medium' },
  severe: { badge: 'bg-severity-severe-tint text-severity-severe', solidText: 'text-severity-severe', solidBg: 'bg-severity-severe' },
  // dangerous is the one solid badge: urgency is spent only where it is earned
  dangerous: {
    badge: 'bg-severity-dangerous text-severity-dangerous-foreground',
    solidText: 'text-severity-dangerous',
    solidBg: 'bg-severity-dangerous',
  },
}

const SEV_CLASS = {
  1: { bar: 'bg-sev1', text: 'text-sev1-ink', tint: 'bg-sev1-tint', icon: 'text-sev1' },
  2: { bar: 'bg-sev2', text: 'text-sev2-ink', tint: 'bg-sev2-tint', icon: 'text-sev2' },
  3: { bar: 'bg-sev3', text: 'text-sev3-ink', tint: 'bg-sev3-tint', icon: 'text-sev3' },
  4: { bar: 'bg-sev4', text: 'text-sev4-ink', tint: 'bg-sev4-tint', icon: 'text-sev4' },
  5: { bar: 'bg-sev5', text: 'text-sev5-ink', tint: 'bg-sev5-tint', icon: 'text-sev5' },
} as const

/* ------------------------------------------------------------ damage scale */

export function damageClasses(severity: DamageSeverity) {
  return DAMAGE_CLASS[severity]
}

export function DamageIcon({
  severity,
  size = 20,
  className,
}: {
  severity: DamageSeverity
  size?: number
  className?: string
}) {
  const Ico = SHAPE_ICON[DAMAGE_SHAPE[severity]]
  return <Ico size={size} weight="fill" className={className} aria-hidden />
}

/**
 * The damage grade as one pill: icon + word, tint background with dark ink
 * (dangerous is solid red). Screen readers hear "Damage severity: Severe" and
 * the plain-English blurb.
 */
export function SeverityBadge({
  severity,
  size = 'md',
  className,
  emptyLabel = 'No damage seen',
}: {
  severity: DamageSeverity | null
  size?: 'sm' | 'md' | 'lg'
  className?: string
  emptyLabel?: string
}) {
  const pad = {
    sm: 'h-6 gap-1 px-2.5 text-caption',
    md: 'h-8 gap-1.5 px-3 text-callout',
    lg: 'h-10 gap-2 px-4 text-body',
  }[size]
  const icon = size === 'sm' ? 14 : size === 'md' ? 18 : 22

  if (!severity) {
    return (
      <span className={cn('inline-flex items-center rounded-full bg-muted font-medium text-muted-foreground', pad, className)}>
        <Info size={icon} aria-hidden />
        {emptyLabel}
      </span>
    )
  }

  const meta = SEVERITY_META[severity]
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full font-medium',
        DAMAGE_CLASS[severity].badge,
        pad,
        className,
      )}
    >
      <DamageIcon severity={severity} size={icon} />
      <span>
        <span className="sr-only">Damage severity: </span>
        {meta.label} damage
      </span>
      <span className="sr-only">. {meta.blurb}</span>
    </span>
  )
}

/* --------------------------------------------------------- complaint scale */

export function SeverityIcon({ value, size = 16, className }: { value: number; size?: number; className?: string }) {
  const level = sevLevel(value)
  const Ico = SHAPE_ICON[SEVERITY[level].icon]
  return <Ico size={size} weight="fill" className={cn(SEV_CLASS[level].icon, className)} aria-hidden />
}

/** Five segments + icon + "3 · Moderate". The old 1-5 complaint scale. */
export function SeverityMeter({
  value,
  showWord = true,
  className,
  compact,
}: {
  value: number
  showWord?: boolean
  className?: string
  compact?: boolean
}) {
  const level = sevLevel(value)
  const meta = SEVERITY[level]
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <SeverityIcon value={level} size={compact ? 14 : 16} />
      <div className="flex gap-0.5" aria-hidden>
        {[1, 2, 3, 4, 5].map((n) => (
          <motion.span
            key={n}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.03 * n, duration: dur.base, ease }}
            className={cn(
              'rounded-hair',
              compact ? 'h-2 w-1.5' : 'h-2.5 w-2',
              n <= level ? SEV_CLASS[level].bar : 'border border-line bg-fill',
            )}
          />
        ))}
      </div>
      {showWord && (
        <span
          className={cn('whitespace-nowrap font-semibold', SEV_CLASS[level].text, compact ? 'text-tiny' : 'text-small')}
          aria-hidden
        >
          <span className="num">{level}</span> · {meta.label}
        </span>
      )}
      <span className="sr-only">
        How serious: {level} of 5, {meta.label}
      </span>
    </div>
  )
}

/** Class set for a complaint severity level, for tiles and pins. */
export function sevClasses(value: number) {
  return SEV_CLASS[sevLevel(value)]
}

/* ------------------------------------------- redesign v2 (target.md §9) */

/** Which of the five severity inks a complaint level (1-5) wears. Level 1 is
 *  neutral; 2-5 reuse the four damage inks, as the monitoring contract maps. */
export type SeverityTone = 'neutral' | 'minor' | 'medium' | 'severe' | 'dangerous'

const COMPLAINT_TONE: Record<1 | 2 | 3 | 4 | 5, SeverityTone> = {
  1: 'neutral',
  2: 'minor',
  3: 'medium',
  4: 'severe',
  5: 'dangerous',
}

/** Written out in full so Tailwind sees every class. */
const TONE_TEXT: Record<SeverityTone, string> = {
  neutral: 'text-severity-neutral',
  minor: 'text-severity-minor',
  medium: 'text-severity-medium',
  severe: 'text-severity-severe',
  dangerous: 'text-severity-dangerous',
}

export function complaintTone(value: number): SeverityTone {
  return COMPLAINT_TONE[sevLevel(value)]
}

/**
 * The complaint scale as one quiet inline label: icon + word in the level's
 * ink (all >= 4.5:1 on white and canvas). Screen readers hear "How serious:
 * 4 of 5, High".
 */
export function ComplaintSeverity({
  value,
  showLevel,
  className,
}: {
  value: number
  /** also show the number, matching the map pin ("4 · High") */
  showLevel?: boolean
  className?: string
}) {
  const level = sevLevel(value)
  const meta = SEVERITY[level]
  const Ico = SHAPE_ICON[meta.icon]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap text-caption font-medium',
        TONE_TEXT[COMPLAINT_TONE[level]],
        className,
      )}
    >
      <Ico size={14} weight="fill" aria-hidden />
      <span aria-hidden>
        {showLevel && <span className="num">{level} · </span>}
        {meta.label}
      </span>
      <span className="sr-only">
        How serious: {level} of 5, {meta.label}
      </span>
    </span>
  )
}

const TONE_BAR: Record<SeverityTone, string> = {
  neutral: 'bg-severity-neutral',
  minor: 'bg-severity-minor',
  medium: 'bg-severity-medium',
  severe: 'bg-severity-severe',
  dangerous: 'bg-severity-dangerous',
}

/**
 * The complaint scale as a five-step bar under its label ("4 · High"), for
 * places with room to show where a level sits on the scale. Filled steps take
 * the level's ink; the rest are a hairline track.
 */
export function SeverityBar({ value, className }: { value: number; className?: string }) {
  const level = sevLevel(value)
  const tone = COMPLAINT_TONE[level]
  return (
    <div className={cn('space-y-2', className)}>
      <ComplaintSeverity value={value} showLevel className="text-callout" />
      <div className="grid grid-cols-5 gap-1" aria-hidden>
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={cn('h-1.5 rounded-full', n <= level ? TONE_BAR[tone] : 'bg-border')} />
        ))}
      </div>
    </div>
  )
}
