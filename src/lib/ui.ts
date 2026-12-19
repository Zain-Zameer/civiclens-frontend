import type { Category, Status } from './types'

export function cn(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ')
}

/* ----------------------------------------------------------- how serious */

/* The OLD complaint scale (1-5). Separate from the four-word damage scale in
   lib/monitoring.ts (contract section 2). Each level has a solid colour for
   the meter, a tint + ink pair for text, and an icon shape, so colour is never
   the only signal (DESIGN.md, Colors). */
export type SeverityShape = 'info' | 'circle' | 'triangle' | 'octagon'

export const SEVERITY = {
  1: { label: 'Minor', varName: '--sev-1', cls: 'sev1', icon: 'info' as SeverityShape },
  2: { label: 'Low', varName: '--sev-2', cls: 'sev2', icon: 'info' as SeverityShape },
  3: { label: 'Moderate', varName: '--sev-3', cls: 'sev3', icon: 'circle' as SeverityShape },
  4: { label: 'High', varName: '--sev-4', cls: 'sev4', icon: 'triangle' as SeverityShape },
  5: { label: 'Urgent', varName: '--sev-5', cls: 'sev5', icon: 'octagon' as SeverityShape },
} as const

export type SevLevel = 1 | 2 | 3 | 4 | 5

export function sevLevel(n: number): SevLevel {
  return Math.max(1, Math.min(5, Math.round(n || 1))) as SevLevel
}

export function sev(n: number) {
  const k = sevLevel(n)
  const v = SEVERITY[k].varName
  return {
    ...SEVERITY[k],
    level: k,
    color: `rgb(var(${v}))`,
    tint: `rgb(var(${v}-tint))`,
    ink: `rgb(var(${v}-ink))`,
  }
}

/* ---------------------------------------------------------------- what */

export const CATEGORY: Record<Category, { label: string; short: string }> = {
  pothole: { label: 'Pothole or broken road', short: 'Pothole' },
  garbage: { label: 'Rubbish pile', short: 'Rubbish' },
  streetlight: { label: 'Broken street light', short: 'Street light' },
  waterlogging: { label: 'Water on the road', short: 'Flooding' },
  sewage: { label: 'Sewage overflow', short: 'Sewage' },
}

/* ------------------------------------------------- where it has got to */
/* Plain language: people read "Being fixed", not "in_progress".          */

export const STATUS_META: Record<Status, { label: string; blurb: string }> = {
  submitted: { label: 'Sent', blurb: 'Your report reached the city' },
  verified: { label: 'Checked', blurb: 'An officer confirmed the problem' },
  assigned: { label: 'Assigned', blurb: 'Given to the team who will fix it' },
  in_progress: { label: 'Being fixed', blurb: 'Work has started on site' },
  resolved: { label: 'Fixed', blurb: 'Fixed, and the photo proves it' },
  rejected: { label: 'Closed', blurb: 'Closed without work' },
}

export const TIMELINE: Status[] = ['submitted', 'verified', 'assigned', 'in_progress', 'resolved']

/* ------------------------------------------------------- ticket number */

/** A short reference a person can read out on the phone: CL-4F2A. */
export function reference(id: string | undefined | null): string {
  if (!id) return 'CL-0000'
  const hex = id.replace(/[^0-9a-f]/gi, '').slice(0, 8)
  const n = parseInt(hex || '0', 16) % 1_679_616 // 36^4
  return 'CL-' + n.toString(36).toUpperCase().padStart(4, '0')
}

/* ----------------------------------------------------------------- time */

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return ''
  const secs = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  if (secs < 60) return 'just now'
  const mins = Math.round(secs / 60)
  if (mins < 60) return `${mins} min ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return hours === 1 ? '1 hour ago' : `${hours} hours ago`
  const days = Math.round(hours / 24)
  if (days < 7) return days === 1 ? 'yesterday' : `${days} days ago`
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

/** "12 Nov, 4:30 pm" */
export function stamp(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  const date = d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
  const time = d
    .toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: true })
    .toLowerCase()
  return `${date}, ${time}`
}

export function durationHuman(fromIso: string, toIso: string): string {
  const ms = new Date(toIso).getTime() - new Date(fromIso).getTime()
  const hours = ms / 3_600_000
  if (hours < 1) return `${Math.max(1, Math.round(ms / 60000))} min`
  if (hours < 48) return `${hours.toFixed(hours < 10 ? 1 : 0)} hours`
  return `${Math.round(hours / 24)} days`
}

export function ageDays(iso: string): number {
  return (Date.now() - new Date(iso).getTime()) / 86_400_000
}

export function shortAddress(address: string | null | undefined): string {
  if (!address) return 'Pinned on the map'
  return address
    .split(',')
    .map((p) => p.trim())
    .slice(0, 2)
    .join(', ')
}

export function greeting(): string {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

/* -------------------------------------------------------------- haptics */

export function haptic(pattern: number | number[] = 10) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* unsupported is fine */
  }
}

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

/* --------------------------------------------------------------- motion */

/* Mirrors the --dur-* and --ease-* tokens in tokens.css, for framer-motion.
   UI motion stays between 150 and 300 ms (DESIGN.md, Motion). */
export const ease = [0.22, 1, 0.36, 1] as const
export const easeMove = [0.65, 0, 0.35, 1] as const
export const easeExit = [0.4, 0, 1, 1] as const
export const dur = { instant: 0.1, fast: 0.15, base: 0.2, slow: 0.3 } as const
export const quick = { duration: dur.base, ease }
/** delay between list items; lists cap the stagger at 6 items */
export const stagger = 0.04
export const sheetSpring = { type: 'spring' as const, stiffness: 320, damping: 32 }
