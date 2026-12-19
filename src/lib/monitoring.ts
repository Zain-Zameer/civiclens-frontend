/**
 * The browser's half of live monitoring ("CCTV mode").
 *
 * Three things live here, in this order:
 *
 * 1. TypeScript mirrors of the shared contract (docs/monitoring-contract.md,
 *    sections 3, 4, 5, 7 and 8). If the backend changes a field, it changes
 *    here too — nowhere else in the frontend spells these shapes out.
 * 2. `monitoringApi`, one method per HTTP endpoint in contract section 8.
 * 3. Pure presentation helpers: the plain-English words and the sentences the
 *    screens print. They are pure on purpose, so they are easy to read and
 *    easy to reuse from any component.
 *
 * Calls go through the same `request()` helper the rest of the app uses, so the
 * base URL, the bearer token and the error sentences are identical everywhere.
 */

import { request } from './api'

/* ======================================================================== */
/* 1. shared literals — contract section 3                                  */
/* ======================================================================== */

export type AssetType = 'road' | 'bridge' | 'wall' | 'pipe' | 'pole' | 'building' | 'other'

export type DamageSeverity = 'minor' | 'medium' | 'severe' | 'dangerous'

export type DamageType =
  | 'crack'
  | 'pothole'
  | 'spalling'
  | 'erosion'
  | 'leak'
  | 'corrosion'
  | 'subsidence'
  | 'collision_damage'
  | 'none'
  | 'other'

export type MonitorMode = 'live' | 'demo'

export type MonitorStatus = 'watching' | 'alerted' | 'paused' | 'repaired' | 'closed'

export type AlertKind =
  | 'detected'
  | 'reminder_50'
  | 'reminder_85'
  | 'overdue'
  | 'verification_failed'
  | 'repaired'

export type ObservationSource = 'screener' | 'grader' | 'upload' | 'sample' | 'proof'

/* ======================================================================== */
/* 2. model + rules contracts — contract sections 4 and 5                   */
/* ======================================================================== */

/** The cheap model's answer about one sampled frame (contract 4.1). */
export interface Screener {
  damage_present: boolean
  asset_type: AssetType
  damage_type: DamageType
  heavy_vehicle_count: number
  needs_grading: boolean
}

/** The expensive model's measurement of the damage (contract 4.2). */
export interface Grader {
  asset_type: AssetType
  damage_type: DamageType
  severity: DamageSeverity
  /** null when the grader could not judge the size at all */
  est_length_cm: number | null
  est_width_mm: number | null
  /** false = nothing of known size in frame, so the sizes above are a guess */
  size_reference_available: boolean
  spreading_signs: boolean
  water_present: boolean
  reasons: string[]
  confidence: number
}

/** One shortening factor the rules engine applied, with its plain reason. */
export interface EstimateFactor {
  name: string
  multiplier: number
  why: string
}

/**
 * The deterioration window. Produced by OUR deterministic code, never by a
 * model (contract section 5) — which is exactly why the UI may explain it.
 */
export interface Estimate {
  window_min_days: number
  window_max_days: number
  confidence: number
  reasons: string[]
  base_min_days: number
  base_max_days: number
  factors: EstimateFactor[]
  /** true = a hairline crack: record it, do not alert anybody */
  log_only: boolean
  severity: DamageSeverity
  asset_type: AssetType
}

/** The before/after check on a repair photo (contract 4.3). */
export interface Verification {
  same_location: boolean
  repaired: boolean
  confidence: number
  notes: string
}

/* ======================================================================== */
/* 3. row shapes — contract section 7                                       */
/* ======================================================================== */

/** One watched spot. */
export interface Monitor {
  id: string
  owner_id: string
  label: string
  asset_type: AssetType
  lat: number | null
  lng: number | null
  address: string | null
  department_id: string | null
  mode: MonitorMode
  status: MonitorStatus
  severity: DamageSeverity | null
  estimate: Estimate | null
  /** sim time the damage we are tracking was first seen */
  detected_sim_at: string | null
  /** REAL seconds between camera checks — a phone camera cannot be sped up */
  check_interval_seconds: number
  next_check_at: string | null
  frames_screened: number
  grades_run: number
  created_at: string
  updated_at: string
}

/** One analysis of one frame or photo. */
export interface Observation {
  id: string
  monitor_id: string
  source: ObservationSource
  image_url: string | null
  screener: Screener | null
  grader: Grader | null
  estimate: Estimate | null
  verification: Verification | null
  severity: DamageSeverity | null
  heavy_vehicle_count: number
  /** SIM timestamp */
  sim_time: string
  /** real timestamp */
  created_at: string
}

/** One scheduled notification to the area official. */
export interface MonitorAlert {
  id: string
  monitor_id: string
  observation_id: string | null
  kind: AlertKind
  severity: DamageSeverity | null
  title: string
  body: string
  image_url: string | null
  /** SIM timestamp — when this reminder comes due */
  due_at: string
  /** real timestamp, null until the tick actually sends it */
  sent_at: string | null
  cancelled_at: string | null
  created_at: string
}

/* ======================================================================== */
/* 4. API payloads — contract section 8                                     */
/* ======================================================================== */

/** The simulated clock, shared by the server and the browser. */
export interface Clock {
  sim_now: string
  speed: number
  paused: boolean
  epoch_real: string
  epoch_sim: string
}

/** One bundled demo photo, as `public/samples/road-damage/samples.json` lists it. */
export interface MonitorSample {
  id: string
  name: string
  file: string
  /** the thumbnail path the browser shows before posting it */
  url: string
  asset_type: AssetType
  /** what the grader ought to say — handy when demoing, not enforced */
  expected_severity: DamageSeverity | null
  note?: string
  /** 'damage' photos are graded; the 'before'/'after' pair demos the repair check */
  role: 'damage' | 'before' | 'after'
}

/** Thresholds and model *names* — never a key (contract section 10). */
export interface MonitorConfig {
  asset_types: AssetType[]
  severities: DamageSeverity[]
  base_windows: Record<string, [number, number]>
  asset_factors: Record<string, number>
  /** re-check cadence in REAL seconds, per severity, per mode */
  intervals: { live: Record<string, number>; demo: Record<string, number> }
  /** how often the browser samples a frame, per mode */
  frame_interval_ms: { live: number; demo: number }
  speeds: { value: number; label: string }[]
  samples: MonitorSample[]
  /** model NAMES only — the key never leaves the server */
  models: { screener: string; grader: string; available: boolean }
  demo_default_speed: number
  hairline_width_mm: number
}

export interface FrameResult {
  /** false when the frame was skipped (cache hit or daily budget) */
  screened: boolean
  skipped_reason?: string
  screener: Screener | null
  graded: boolean
  grader: Grader | null
  estimate: Estimate | null
  monitor: Monitor
  /** alerts this one frame created */
  alerts: MonitorAlert[]
}

export interface GradeResult {
  grader: Grader | null
  estimate: Estimate | null
  observation_id: string
  monitor: Monitor
  alerts: MonitorAlert[]
}

export interface ProofResult {
  verification: Verification | null
  passed: boolean
  monitor: Monitor
  alerts: MonitorAlert[]
}

export interface MonitorDetail {
  monitor: Monitor
  observations: Observation[]
  alerts: MonitorAlert[]
}

export interface TickResult {
  sim_now: string
  sent: MonitorAlert[]
  due_checks: string[]
}


/* Every call goes through the shared `request` helper in api.ts, so the base URL,
   the bearer token and the error messages stay identical across the whole app. */
const P = '/api/monitoring'

/** One method per row of contract section 8. */
export const monitoringApi = {
  config: () => request<MonitorConfig>(`${P}/config`),

  monitors: () => request<Monitor[]>(`${P}/monitors`),

  createMonitor: (body: {
    label: string
    asset_type: AssetType
    lat?: number | null
    lng?: number | null
    address?: string | null
    mode: MonitorMode
  }) => request<Monitor>(`${P}/monitors`, { method: 'POST', body: JSON.stringify(body) }),

  monitor: (id: string) => request<MonitorDetail>(`${P}/monitors/${id}`),

  /** one sampled camera frame — the cheap screener looks at it */
  frame: (id: string, image: Blob) => {
    const fd = new FormData()
    fd.append('image', image, 'frame.jpg')
    return request<FrameResult>(`${P}/monitors/${id}/frame`, { method: 'POST', body: fd })
  },

  /** a deliberate photo — always reaches the expensive grader */
  photo: (id: string, image: Blob) => {
    const fd = new FormData()
    fd.append('image', image, 'photo.jpg')
    return request<GradeResult>(`${P}/monitors/${id}/photo`, { method: 'POST', body: fd })
  },

  /** a bundled demo photo, named by id */
  sample: (id: string, sample: string) =>
    request<GradeResult>(`${P}/monitors/${id}/sample`, {
      method: 'POST',
      body: JSON.stringify({ sample }),
    }),

  /** the repair photo: reminders only stop when this passes */
  proof: (id: string, image: Blob) => {
    const fd = new FormData()
    fd.append('image', image, 'proof.jpg')
    return request<ProofResult>(`${P}/monitors/${id}/proof`, { method: 'POST', body: fd })
  },

  /** demo mode: use the bundled "after" photo as the repair proof */
  sampleProof: (id: string, sample: string) =>
    request<ProofResult>(`${P}/monitors/${id}/sample-proof`, {
      method: 'POST',
      body: JSON.stringify({ sample }),
    }),

  setState: (
    id: string,
    patch: { status?: MonitorStatus; asset_type?: AssetType; mode?: MonitorMode; label?: string },
  ) => request<Monitor>(`${P}/monitors/${id}/state`, { method: 'POST', body: JSON.stringify(patch) }),

  clock: () => request<Clock>(`${P}/clock`),

  setClock: (body: { speed?: number; paused?: boolean; reset?: boolean }) =>
    request<Clock>(`${P}/clock`, { method: 'POST', body: JSON.stringify(body) }),

  /** nudge the server to send anything now due on the sim clock */
  tick: () => request<TickResult>(`${P}/tick`, { method: 'POST' }),

  alerts: () => request<MonitorAlert[]>(`${P}/alerts`),
}

/* ======================================================================== */
/* 6. plain-English words                                                   */
/* ======================================================================== */

/**
 * The four damage grades, mapped onto the severity colours that already exist
 * in tokens.css. Colour is never the only signal — the label is always drawn
 * next to it, and the blurb is read out to screen readers.
 */
export const SEVERITY_META: Record<
  DamageSeverity,
  { label: string; blurb: string; varName: string }
> = {
  minor: {
    label: 'Minor',
    blurb: 'Small and worth watching, but nothing to send a crew for yet.',
    varName: '--sev-2',
  },
  medium: {
    label: 'Medium',
    blurb: 'Real damage that will need fixing within the next few months.',
    varName: '--sev-3',
  },
  severe: {
    label: 'Serious',
    blurb: 'Getting bad quickly — this one needs fixing soon.',
    varName: '--sev-4',
  },
  dangerous: {
    label: 'Dangerous',
    blurb: 'Unsafe right now. Somebody should look at it today.',
    varName: '--sev-5',
  },
}

export const ASSET_LABEL: Record<AssetType, string> = {
  road: 'Road',
  bridge: 'Bridge',
  wall: 'Wall',
  pipe: 'Pipe',
  pole: 'Pole',
  building: 'Building',
  other: 'Something else',
}

export const DAMAGE_LABEL: Record<DamageType, string> = {
  crack: 'Crack',
  pothole: 'Pothole',
  spalling: 'Surface breaking up',
  erosion: 'Washed away',
  leak: 'Leak',
  corrosion: 'Rust',
  subsidence: 'Ground sinking',
  collision_damage: 'Hit by a vehicle',
  none: 'No damage',
  other: 'Something else',
}

export const ALERT_META: Record<AlertKind, { label: string; blurb: string }> = {
  detected: {
    label: 'Damage found',
    blurb: 'The first alert, sent to the area official as soon as damage was graded.',
  },
  reminder_50: {
    label: 'Halfway reminder',
    blurb: 'A nudge once half the repair window has passed.',
  },
  reminder_85: {
    label: 'Nearly out of time',
    blurb: 'A second nudge near the end of the window.',
  },
  overdue: {
    label: 'Overdue',
    blurb: 'The window ran out and nothing has been fixed. This escalates.',
  },
  verification_failed: {
    label: 'Repair photo refused',
    blurb: 'The after-photo did not show a real repair, so the issue stays open.',
  },
  repaired: {
    label: 'Fixed and verified',
    blurb: 'A repair photo passed the before/after check. Reminders stop here.',
  },
}

/** The colour for a grade, ready to drop into a `style` prop. */
export function severityColor(severity: DamageSeverity): string {
  return `rgb(var(${SEVERITY_META[severity].varName}))`
}

/* ======================================================================== */
/* 7. sentences the screens print                                           */
/* ======================================================================== */

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

/**
 * "about 4 to 6 months".
 *
 * The unit is chosen the same way the backend does, so the two never disagree
 * on screen: short windows stay in days, medium ones read better in weeks, and
 * anything long becomes months.
 */
export function formatWindow(estimate: Estimate | null): string {
  if (!estimate) return 'no estimate yet'

  const min = Math.max(1, Math.round(estimate.window_min_days))
  const max = Math.max(min, Math.round(estimate.window_max_days))

  if (max < 21) {
    return min === max ? `about ${plural(max, 'day')}` : `about ${min} to ${plural(max, 'day')}`
  }
  if (max < 70) {
    const a = Math.max(1, Math.round(min / 7))
    const b = Math.max(a, Math.round(max / 7))
    return a === b ? `about ${plural(b, 'week')}` : `about ${a} to ${plural(b, 'week')}`
  }
  const a = Math.max(1, Math.round(min / 30))
  const b = Math.max(a, Math.round(max / 30))
  return a === b ? `about ${plural(b, 'month')}` : `about ${a} to ${plural(b, 'month')}`
}

/**
 * "3 months 12 days" — used for countdowns on the simulated clock, where a
 * minute of real time can be a month, so the big unit has to come first.
 */
export function formatSimDuration(ms: number): string {
  const totalMinutes = Math.floor(Math.max(0, ms) / 60_000)
  if (totalMinutes < 1) return 'less than a minute'

  const days = Math.floor(totalMinutes / 1440)
  const months = Math.floor(days / 30)
  const restDays = days - months * 30
  const hours = Math.floor((totalMinutes % 1440) / 60)
  const minutes = totalMinutes % 60

  if (months > 0) {
    return restDays > 0 ? `${plural(months, 'month')} ${plural(restDays, 'day')}` : plural(months, 'month')
  }
  if (days > 0) {
    return hours > 0 ? `${plural(days, 'day')} ${plural(hours, 'hour')}` : plural(days, 'day')
  }
  if (hours > 0) {
    return minutes > 0 ? `${plural(hours, 'hour')} ${plural(minutes, 'min')}` : plural(hours, 'hour')
  }
  return plural(minutes, 'min')
}

/**
 * How long until `dueIso`, measured on the simulated clock.
 * Returns the sentence as well as a flag, so callers can colour it red
 * without re-doing the arithmetic.
 */
export function simCountdown(
  dueIso: string | null | undefined,
  simNowIso: Date | string | null | undefined,
): { overdue: boolean; text: string } {
  if (!dueIso || !simNowIso) return { overdue: false, text: '—' }

  const due = new Date(dueIso).getTime()
  const now = simNowIso instanceof Date ? simNowIso.getTime() : new Date(simNowIso).getTime()
  if (!Number.isFinite(due) || !Number.isFinite(now)) return { overdue: false, text: '—' }

  const diff = due - now
  if (diff <= 0) return { overdue: true, text: `${formatSimDuration(-diff)} overdue` }
  return { overdue: false, text: `${formatSimDuration(diff)} left` }
}

/** "12 Mar 2027, 4:30 pm" — a sim timestamp, which may be years from today. */
export function simStamp(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const date = d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  const time = d
    .toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: true })
    .toLowerCase()
  return `${date}, ${time}`
}

/**
 * "42 frames looked at, 6 sent to the AI, 36 skipped as unchanged".
 * The cost story, in the words the brief asks for.
 */
export function frameCostStory(s: { sampled: number; sent: number; skipped: number }): string {
  return `${s.sampled} frames looked at, ${s.sent} sent to the AI, ${s.skipped} skipped as unchanged`
}
