/**
 * "Live watch": the CCTV console. Routes: /app/watch and /official/watch,
 * with `?mode=demo` for the classroom demo.
 *
 * Point the phone at something public. The browser samples one frame every few
 * seconds (never a stream: contract section 9), skips frames that look the
 * same as the last one it sent, and posts the rest to the cheap screener. When
 * the screener finds damage the server runs the expensive grader, our rules
 * engine turns that into a window, and alerts are planned on the sim clock.
 *
 * The screen, top to bottom:
 *
 *   console (media)   header · feed with HUD + reticle · demo samples · "what just happened"
 *   paper             the estimate and its window bar · alerts sent · repair proof
 *   dock (sticky)     live/demo · shutter (full photo) · watch on/off (or the demo clock)
 *
 * Choices worth reading:
 *
 * * Demo mode turns the camera OFF and the bundled sample photos drive the same
 *   pipeline. A classroom has bad light and no potholes. The mode lives in the
 *   URL, so coming back from the dashboard never flips to live and pops a
 *   camera prompt mid-demo.
 * * The reticle frames the whole analysed picture. The models return no
 *   coordinates, so a box on the crack would be invented data.
 * * Skipped frames are shown, not hidden: "same view, not sent" is the cost
 *   control working, and it is worth pointing at.
 */

import {
  ArrowRight,
  CaretDown,
  CaretLeft,
  ChartBar,
  CircleNotch,
  FastForward,
  Images,
  Pause,
  Play,
  UploadSimple,
  VideoCamera,
  VideoCameraSlash,
  SealCheck,
  WarningCircle,
  X,
  XCircle,
  Camera,
  CameraRotate,
} from '@phosphor-icons/react'
import { useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'

import { Button, Chip, ErrorState, IconButton, LinkButton, SectionTitle, Skeleton, LoadingGroup } from '../../components/monitor/ui'
import { Sheet } from '../../components/Sheet'
import { Screen, useDocumentTitle } from '../../components/shell'
import { CameraPane, HudChip } from '../../components/monitor/CameraPane'
import { ClockSheet, speedShort } from '../../components/monitor/ClockSheet'
import { SampleStrip, orderSamples, type DemoSample } from '../../components/monitor/DemoControls'
import { EstimateCard } from '../../components/monitor/EstimateCard'
import { NotificationLog, isUrgent, sentAlerts } from '../../components/monitor/NotificationLog'
import { PipelineStrip, type PipelineStep } from '../../components/monitor/PipelineStrip'
import { ProofChecking, ProofVerdict, type ProofOutcome } from '../../components/monitor/ProofPanel'
import { SeverityBadge } from '../../components/monitor/SeverityBadge'
import { ApiError } from '../../lib/api'
import { useCamera, useFrameSampler } from '../../lib/camera'
import {
  ALERT_META,
  ASSET_LABEL,
  DAMAGE_LABEL,
  SEVERITY_META,
  formatWindow,
  frameCostStory,
  monitoringApi,
  simStamp,
  type AssetType,
  type FrameResult,
  type Grader,
  type GradeResult,
  type Monitor,
  type MonitorConfig,
  type MonitorDetail,
  type MonitorMode,
  type Observation,
  type ProofResult,
  type Screener,
} from '../../lib/monitoring'
import { currentPosition } from '../../lib/photo'
import { useSimClock } from '../../lib/simClock'
import { useAuth } from '../../lib/store'
import { cn, haptic, timeAgo } from '../../lib/ui'

/* How often the browser even *considers* a frame. Real seconds, never sim
   seconds: a phone camera cannot be sped up (contract section 6). Used until
   GET /config answers with its own `frame_interval_ms`. */
const FRAME_INTERVAL = { live: 10_000, demo: 4_000 } as const

/* Shown until GET /config answers, so the clock sheet is never empty. */
const FALLBACK_SPEEDS = [
  { value: 1, label: 'Real time' },
  { value: 3600, label: '1 hour a second' },
  { value: 43200, label: '1 month a minute' },
  { value: 86400, label: '2 months a minute' },
]

const ASSET_ORDER: AssetType[] = ['road', 'bridge', 'wall', 'pipe', 'pole', 'building', 'other']

/** Real ms between refreshes of the alerts and observations on this screen. */
const POLL_MS = 4000

/* The server returns a few more fields than lib/monitoring.ts types. They are
   read here, optionally, for the UI only. */
type FrameExtra = FrameResult & { grade_skipped_reason?: string | null }
type GradeExtra = GradeResult & { image_url?: string | null; note?: string | null }
type ProofExtra = ProofResult & { before_image_url?: string | null; after_image_url?: string | null }

/**
 * A sentence a person can act on. 0 = server unreachable; 404 and 409 carry
 * sentences the backend wrote for people ("nothing to compare against").
 * Anything else may be a raw exception, so the plain fallback is shown.
 */
function errorText(err: unknown, fallback: string): string {
  if (err instanceof ApiError && [0, 404, 409].includes(err.status) && err.message) return err.message
  return fallback
}

/* camera.ts turns browser errors into sentences; this sorts them into the
   four designed states so each gets the right way forward. */
type CamProblem = 'insecure' | 'denied' | 'none' | 'busy' | 'other'
function cameraProblem(message: string): CamProblem {
  if (/https/i.test(message)) return 'insecure'
  if (/permission/i.test(message)) return 'denied'
  if (/no camera/i.test(message)) return 'none'
  if (/another app/i.test(message)) return 'busy'
  return 'other'
}
const CAM_TITLE: Record<CamProblem, string> = {
  insecure: 'The camera needs a secure page',
  denied: 'Camera permission is off',
  none: 'No camera on this device',
  busy: 'The camera is busy',
  other: "The camera didn't start",
}

/** A short HUD version of the server's skip reasons. */
function shortSkip(reason: string | undefined | null): string {
  if (!reason) return 'Frame skipped'
  if (/already checked/i.test(reason)) return 'Seen before: answered from cache'
  if (/no ai key/i.test(reason)) return 'No AI key on the server'
  if (/could not answer/i.test(reason)) return "Screener didn't answer: skipped"
  return 'Frame skipped'
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

/** Re-render every `ms` while `on`, for the "next frame in" countdown. */
function useNow(ms: number, on: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!on) return
    const id = window.setInterval(() => setNow(Date.now()), ms)
    return () => window.clearInterval(id)
  }, [ms, on])
  return now
}

/** True only once `on` has stayed true for `ms`: hides a flash on fast skips. */
function useLagged(on: boolean, ms: number): boolean {
  const [v, setV] = useState(false)
  useEffect(() => {
    if (!on) {
      setV(false)
      return
    }
    const t = window.setTimeout(() => setV(true), ms)
    return () => window.clearTimeout(t)
  }, [on, ms])
  return v
}

/* What the last frame did, for the HUD and the pipeline strip. */
type FrameEvent =
  | { kind: 'sent' }
  | { kind: 'same' }
  | { kind: 'server-skip'; reason: string | null }
  | { kind: 'error' }

/* What the feed is showing instead of the video. */
interface Still {
  url: string
  alt: string
  tag: 'SAMPLE' | 'PHOTO' | 'PROOF' | 'LAST FRAME'
  sampleId?: string
}

/* The latest answer, pinned to the reticle. */
type Shown = { kind: 'grade'; grader: Grader } | { kind: 'screen'; screener: Screener }

const DAMAGE_SOURCES = new Set(['grader', 'upload', 'sample'])

export function WatchScreen() {
  // Residents live under /app, the area official under /official. Both get this
  // screen, so every link is built from the signed-in role.
  const home = useAuth().role === 'official' ? '/official' : '/app'
  const navigate = useNavigate()
  const reduce = useReducedMotion() ?? false
  useDocumentTitle('Live watch')

  /* The mode lives in the URL (?mode=demo), so it survives a trip to the
     dashboard and back. No param means live, as before. */
  const [params, setParams] = useSearchParams()
  const mode: MonitorMode = params.get('mode') === 'demo' ? 'demo' : 'live'
  const setMode = useCallback(
    (m: MonitorMode) => {
      setParams(
        (p) => {
          const next = new URLSearchParams(p)
          next.set('mode', m)
          return next
        },
        { replace: true },
      )
    },
    [setParams],
  )

  const [config, setConfig] = useState<MonitorConfig | null>(null)
  const [configError, setConfigError] = useState(false)
  const [monitor, setMonitor] = useState<Monitor | null>(null)
  const [monitorError, setMonitorError] = useState<string | null>(null)
  const [monitorAttempt, setMonitorAttempt] = useState(0)
  // ?asset=bridge lets the dashboard send you back to the same kind of watch.
  const [assetType, setAssetType] = useState<AssetType>(() => {
    const wanted = params.get('asset') as AssetType | null
    return wanted && ASSET_ORDER.includes(wanted) ? wanted : 'road'
  })
  const [watching, setWatching] = useState(true)

  // the latest answers, for the pipeline strip and the reticle
  const [screener, setScreener] = useState<Screener | null>(null)
  const [grader, setGrader] = useState<Grader | null>(null)
  const [gradedAt, setGradedAt] = useState<string | null>(null)
  const [gradeNote, setGradeNote] = useState<string | null>(null)
  const [gradeStale, setGradeStale] = useState(false)
  const [shown, setShown] = useState<Shown | null>(null)
  const [lastFrame, setLastFrame] = useState<FrameEvent | null>(null)
  const [lastSource, setLastSource] = useState<'frame' | 'sample' | 'photo' | null>(null)
  const [resultKey, setResultKey] = useState(0)
  const [still, setStill] = useState<Still | null>(null)

  const [busySample, setBusySample] = useState<string | null>(null)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [proofBusy, setProofBusy] = useState(false)
  const [proofPending, setProofPending] = useState<{ before: string | null; after: string | null } | null>(null)
  const [proof, setProof] = useState<ProofOutcome | null>(null)
  const [proofError, setProofError] = useState<string | null>(null)

  const [detail, setDetail] = useState<MonitorDetail | null>(null)
  const [detailError, setDetailError] = useState(false)
  const [ticking, setTicking] = useState(false)

  const [assetOpen, setAssetOpen] = useState(false)
  const [clockOpen, setClockOpen] = useState(false)

  // screen-reader announcements: polite for results, assertive for urgent alerts
  const [said, setSaid] = useState('')
  const [urgent, setUrgent] = useState('')

  const clock = useSimClock()
  const photoInput = useRef<HTMLInputElement | null>(null)
  const proofInput = useRef<HTMLInputElement | null>(null)
  const proofSection = useRef<HTMLElement | null>(null)
  const objectUrls = useRef<string[]>([])

  // Stops a late response from writing into a screen the user has left.
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    const urls = objectUrls.current
    return () => {
      alive.current = false
      urls.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [])

  const localUrl = useCallback((file: Blob) => {
    const url = URL.createObjectURL(file)
    objectUrls.current.push(url)
    return url
  }, [])

  /* ------------------------------------------------------------- config */

  const loadConfig = useCallback(async () => {
    setConfigError(false)
    try {
      const c = await monitoringApi.config()
      if (alive.current) setConfig(c)
    } catch {
      if (alive.current) setConfigError(true)
    }
  }, [])

  useEffect(() => {
    void loadConfig()
  }, [loadConfig])

  /* ------------------------------------------- the monitor we write into */

  /**
   * Reuse the owner's newest monitor for this asset AND this mode, or make
   * one. The asset type matters to the rules engine, and a demo session must
   * never write into a live watch (or the other way round).
   */
  const ensureMonitor = useCallback(async (wantType: AssetType, wantMode: MonitorMode): Promise<Monitor> => {
    const mine = await monitoringApi.monitors()
    const match = mine.find((m) => m.asset_type === wantType && m.mode === wantMode && m.status !== 'closed')
    if (match) return match

    // The classroom has poor GPS, so location is a bonus, never a blocker.
    let lat: number | null = null
    let lng: number | null = null
    try {
      const pos = await currentPosition(6000)
      lat = pos.lat
      lng = pos.lng
    } catch {
      /* no fix, or permission refused: carry on without coordinates */
    }

    return monitoringApi.createMonitor({
      label: `Live watch: ${ASSET_LABEL[wantType]}`,
      asset_type: wantType,
      lat,
      lng,
      mode: wantMode,
    })
  }, [])

  useEffect(() => {
    let cancelled = false
    setMonitorError(null)
    void (async () => {
      try {
        const m = await ensureMonitor(assetType, mode)
        if (cancelled || !alive.current) return
        setMonitor(m)
      } catch (err) {
        if (cancelled || !alive.current) return
        setMonitorError(errorText(err, 'The server did not answer. Check it is running, then try again.'))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [assetType, mode, ensureMonitor, monitorAttempt])

  // While switching mode the old monitor is still in state for a moment; the
  // camera and the sampler wait for the one that matches, so no frame is ever
  // written into the wrong watch.
  const monitorReady = !!monitor && monitor.mode === mode
  const monitorId = monitor?.id ?? null
  const monitorIdRef = useRef<string | null>(null)
  monitorIdRef.current = monitorId

  /* A different monitor is a different story: clear the last one's answers. */
  const seenAlerts = useRef<Set<string> | null>(null)
  useEffect(() => {
    setScreener(null)
    setGrader(null)
    setGradedAt(null)
    setGradeNote(null)
    setGradeStale(false)
    setShown(null)
    setLastFrame(null)
    setLastSource(null)
    setProof(null)
    setProofError(null)
    setDetail(null)
    seenAlerts.current = null
  }, [monitorId])

  // A sample or photo on the feed belongs to the mode it was taken in.
  useEffect(() => {
    setStill(null)
  }, [mode])

  /* ------------------------------- alerts + observations, polled (GET only) */

  const loadDetail = useCallback(async (id: string) => {
    try {
      const next = await monitoringApi.monitor(id)
      if (!alive.current || monitorIdRef.current !== id) return
      setDetail(next)
      setMonitor(next.monitor)
      setDetailError(false)
    } catch {
      if (alive.current && monitorIdRef.current === id) setDetailError(true)
    }
  }, [])

  useEffect(() => {
    if (!monitorId) return
    void loadDetail(monitorId)
    // read-only refresh for alerts; skipped while the tab is hidden
    const timer = window.setInterval(() => {
      if (!document.hidden) void loadDetail(monitorId)
    }, POLL_MS)
    return () => window.clearInterval(timer)
  }, [monitorId, loadDetail])

  /* Announce alerts the moment they arrive. Overdue / dangerous ones
     interrupt (role="alert"); the rest are polite. */
  useEffect(() => {
    if (!detail) return
    const sent = sentAlerts(detail.alerts)
    if (seenAlerts.current === null) {
      seenAlerts.current = new Set(sent.map((a) => a.id))
      return
    }
    const seen = seenAlerts.current
    const fresh = sent.filter((a) => !seen.has(a.id))
    if (!fresh.length) return
    fresh.forEach((a) => seen.add(a.id))
    const words = (list: typeof fresh) => list.map((a) => a.title || ALERT_META[a.kind].label).join('. ')
    const loud = fresh.filter(isUrgent)
    const calm = fresh.filter((a) => !isUrgent(a))
    haptic(loud.length ? [20, 40, 20] : 12)
    if (loud.length) setUrgent(`Alert sent to the area official: ${words(loud)}`)
    if (calm.length) setSaid(`Alert sent to the area official: ${words(calm)}`)
  }, [detail])

  /* ------------------------------------------------------- the camera */

  // Demo mode runs on bundled photos, so the camera is stopped entirely:
  // no permission prompt, no battery, nothing to go wrong on stage.
  const cameraOn = mode === 'live' && monitorReady && watching
  const cam = useCamera({ enabled: cameraOn, facing: 'environment' })

  const intervalMs = config?.frame_interval_ms?.[mode] ?? FRAME_INTERVAL[mode]

  const say = useCallback((text: string) => setSaid(text), [])

  const announceGrade = useCallback(
    (g: Grader, estimateWords: string | null) => {
      if (g.damage_type === 'none') {
        say('The grader found no damage.')
        return
      }
      say(
        `Damage found: ${SEVERITY_META[g.severity].label}, ${DAMAGE_LABEL[g.damage_type].toLowerCase()}, ` +
          `${Math.round(g.confidence * 100)} percent confident.` +
          (estimateWords ? ` May get worse in ${estimateWords}, an estimate.` : ''),
      )
    },
    [say],
  )

  const onFrame = useCallback(
    async ({ blob }: { blob: Blob; hash: string }) => {
      if (!monitorId) return
      try {
        const res = (await monitoringApi.frame(monitorId, blob)) as FrameExtra
        if (!alive.current) return
        setMonitor(res.monitor)
        if (res.screener) setScreener(res.screener)
        if (res.alerts.length) haptic(12)

        // ---- presentation only from here: what the pipeline strip shows
        setLastSource('frame')
        setLastFrame(res.screened ? { kind: 'sent' } : { kind: 'server-skip', reason: res.skipped_reason ?? null })
        setStill(null) // a fresh live answer replaces a full photo on the feed
        if (res.grader) {
          setGrader(res.grader)
          setGradedAt(new Date().toISOString())
          setGradeNote(null)
          setGradeStale(false)
          setShown({ kind: 'grade', grader: res.grader })
          announceGrade(res.grader, res.estimate ? formatWindow(res.estimate) : null)
        } else {
          const damage = !!res.screener?.damage_present
          const failed = res.screened && damage && !res.graded && !res.grade_skipped_reason
          setGradeStale(failed)
          setGradeNote(
            failed
              ? 'The grader could not answer this time, so the last grade stands.'
              : (res.grade_skipped_reason ?? null),
          )
          if (res.screener) setShown({ kind: 'screen', screener: res.screener })
        }
        setResultKey((k) => k + 1)
        if (res.graded || res.alerts.length) void loadDetail(monitorId)
      } catch (err) {
        // A failed frame is not worth a toast every 10 seconds; the pipeline
        // strip says so quietly and the next frame tries again.
        if (import.meta.env.DEV) console.warn('frame failed', err)
        if (alive.current) setLastFrame({ kind: 'error' })
      }
    },
    [monitorId, announceGrade, loadDetail],
  )

  const samplerOn = cameraOn && !!monitorId
  const sampler = useFrameSampler(cam.videoRef, {
    enabled: samplerOn,
    intervalMs,
    maxPx: 512,
    quality: 0.6,
    sameFrameDistance: 4,
    onFrame,
  })

  /* The sampler skips near-identical frames without telling anyone. Watch its
     counter so the HUD can say "same view, not sent": cost control, visible. */
  const prevSkipped = useRef(sampler.skipped)
  useEffect(() => {
    if (sampler.skipped > prevSkipped.current) {
      setLastFrame({ kind: 'same' })
      setLastSource('frame')
    }
    prevSkipped.current = sampler.skipped
  }, [sampler.skipped])

  /* "Next frame in 6 s". The sampler's timer starts when it is enabled, so we
     note that moment and count the same interval. */
  const [samplerSince, setSamplerSince] = useState<number | null>(null)
  useEffect(() => {
    setSamplerSince(samplerOn ? Date.now() : null)
  }, [samplerOn, intervalMs])
  const now = useNow(1000, samplerOn)
  const nextFrameIn =
    samplerSince !== null
      ? Math.max(1, Math.ceil((intervalMs - ((now - samplerSince) % intervalMs)) / 1000))
      : null

  /* --------------------------------------------------------- the actions */

  const applyGrade = useCallback(
    (res: GradeExtra) => {
      setMonitor(res.monitor)
      if (res.alerts.length) haptic(14)

      // ---- presentation only
      setScreener(null)
      if (res.grader) {
        setGrader(res.grader)
        setGradedAt(new Date().toISOString())
        setGradeNote(null)
        setGradeStale(false)
        setShown({ kind: 'grade', grader: res.grader })
        announceGrade(res.grader, res.estimate ? formatWindow(res.estimate) : null)
      } else {
        setGradeStale(true)
        setGradeNote(res.note ?? 'The grader could not answer this time, so the last grade stands.')
        say('The grader did not answer this time. The last grade is kept.')
      }
      setResultKey((k) => k + 1)
      void loadDetail(res.monitor.id)
    },
    [announceGrade, loadDetail, say],
  )

  const pickSample = useCallback(
    async (sample: DemoSample) => {
      if (!monitorId) return
      setBusySample(sample.id)
      setLastSource('sample')
      setStill({ url: sample.url, alt: sample.description, tag: 'SAMPLE', sampleId: sample.id })
      setShown(null)
      say(`Analysing sample ${sample.step}.`)
      try {
        const res = (await monitoringApi.sample(monitorId, sample.id)) as GradeExtra
        if (!alive.current) return
        applyGrade(res)
      } catch (err) {
        toast.error(errorText(err, 'That sample could not be analysed. Try again.'))
      } finally {
        if (alive.current) setBusySample(null)
      }
    },
    [monitorId, applyGrade, say],
  )

  const sendPhoto = useCallback(
    async (file: File | undefined) => {
      if (!file || !monitorId) return
      setPhotoBusy(true)
      setLastSource('photo')
      setStill({ url: localUrl(file), alt: 'The full photo you just took', tag: 'PHOTO' })
      setShown(null)
      say('Sending your photo to the grader.')
      try {
        const res = (await monitoringApi.photo(monitorId, file)) as GradeExtra
        if (!alive.current) return
        applyGrade(res)
      } catch (err) {
        toast.error(errorText(err, 'That photo could not be graded. Try again.'))
      } finally {
        if (alive.current) setPhotoBusy(false)
      }
    },
    [monitorId, applyGrade, localUrl, say],
  )

  // The damage photo the server compares a repair against: its newest damage
  // observation with a picture (the same rule as service._latest_damage_image).
  const observations = useMemo<Observation[]>(
    () => [...(detail?.observations ?? [])].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)),
    [detail],
  )
  const latestDamageImage = useMemo(
    () => observations.find((o) => DAMAGE_SOURCES.has(o.source) && o.image_url)?.image_url ?? null,
    [observations],
  )

  const finishProof = useCallback(
    (res: ProofExtra, before: string | null, after: string | null) => {
      setMonitor(res.monitor)
      const outcome: ProofOutcome = {
        verification: res.verification,
        passed: res.passed,
        before: res.before_image_url ?? before,
        after: res.after_image_url ?? after,
      }
      setProof(outcome)
      say(
        res.passed
          ? 'Repair verified. The reminders stop here.'
          : 'Repair not verified. The issue stays open and the reminders carry on.',
      )
      haptic(res.passed ? 14 : [20, 40, 20])
      void loadDetail(res.monitor.id)
    },
    [loadDetail, say],
  )

  const startProof = useCallback(
    (before: string | null, after: string | null) => {
      setProofBusy(true)
      setProofError(null)
      setProof(null)
      setProofPending({ before, after })
      say('Comparing the repair photo with the damage photo.')
      window.setTimeout(
        () => proofSection.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }),
        50,
      )
    },
    [reduce, say],
  )

  const sendProof = useCallback(
    async (file: File | undefined) => {
      if (!file || !monitorId) return
      const after = localUrl(file)
      startProof(latestDamageImage, after)
      try {
        const res = (await monitoringApi.proof(monitorId, file)) as ProofExtra
        if (!alive.current) return
        finishProof(res, latestDamageImage, after)
      } catch (err) {
        if (!alive.current) return
        setProofError(errorText(err, 'That repair photo could not be checked. Try again.'))
      } finally {
        if (alive.current) {
          setProofBusy(false)
          setProofPending(null)
        }
      }
    },
    [monitorId, latestDamageImage, localUrl, startProof, finishProof],
  )

  /* Demo mode has no camera, so the bundled "after" photo stands in for the
     official's proof. Same check, same consequences. */
  const sendSampleProof = useCallback(
    async (sample: DemoSample) => {
      if (!monitorId) return
      startProof(latestDamageImage, sample.url)
      setBusySample(sample.id)
      setShown(null)
      setStill({ url: sample.url, alt: sample.description, tag: 'PROOF', sampleId: sample.id })
      try {
        const res = (await monitoringApi.sampleProof(monitorId, sample.id)) as ProofExtra
        if (!alive.current) return
        finishProof(res, latestDamageImage, sample.url)
      } catch (err) {
        if (!alive.current) return
        setProofError(errorText(err, 'That repair photo could not be checked. Try again.'))
      } finally {
        if (alive.current) {
          setProofBusy(false)
          setProofPending(null)
          setBusySample(null)
        }
      }
    },
    [monitorId, latestDamageImage, startProof, finishProof],
  )

  const tick = useCallback(async () => {
    setTicking(true)
    try {
      const res = await monitoringApi.tick()
      await clock.refresh()
      if (monitorId) await loadDetail(monitorId)
      toast.success(res.sent.length ? `${plural(res.sent.length, 'alert')} sent` : 'Nothing is due on the clock yet')
    } catch (err) {
      toast.error(errorText(err, 'The check could not run. Try again.'))
    } finally {
      if (alive.current) setTicking(false)
    }
  }, [clock, loadDetail, monitorId])

  /* ----------------------------------------------------------- display */

  const speeds = useMemo(() => (config?.speeds?.length ? config.speeds : FALLBACK_SPEEDS), [config])
  const samples = useMemo(() => orderSamples(config?.samples ?? []), [config])

  // The demo only reads well at demo speed, so switching into demo mode nudges
  // a real-time clock up to a month a minute. The user can still pick 1x after.
  useEffect(() => {
    if (mode !== 'demo' || !clock.clock || clock.clock.speed !== 1) return
    void clock.setSpeed(config?.demo_default_speed ?? 43200)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, clock.clock?.speed, config?.demo_default_speed])

  const severity = monitor?.severity ?? null
  const estimate = monitor?.estimate ?? null
  const alerts = detail?.alerts ?? []

  // Coming back to the screen: show the last grade and the last picture.
  const lastGradedObs = useMemo(() => observations.find((o) => o.grader) ?? null, [observations])
  const lastImageObs = useMemo(() => observations.find((o) => o.image_url) ?? null, [observations])
  const shownGrader = grader ?? lastGradedObs?.grader ?? null
  const shownGradedAt = gradedAt ?? lastGradedObs?.created_at ?? null

  const frameBusy = useLagged(mode === 'live' && sampler.busy, 150)
  const analysing = frameBusy || !!busySample || photoBusy || proofBusy

  const feedStill: Still | null =
    still ??
    (mode === 'demo' && lastImageObs?.image_url
      ? { url: lastImageObs.image_url, alt: 'The last photo the AI looked at', tag: 'LAST FRAME' }
      : null)

  const pinnedResult: Shown | null =
    shown ?? (mode === 'demo' && !still && lastImageObs?.grader ? { kind: 'grade', grader: lastImageObs.grader } : null)

  const camProblem = cam.error ? cameraProblem(cam.error) : null
  const streaming = mode === 'live' && !!cam.stream && !cam.error

  /* ----------------------------------------------------- the feed's parts */

  let cover: ReactNode = null
  if (monitorError) {
    cover = (
      <div role="alert" className="flex flex-col items-center gap-3">
        <WarningCircle size={32} weight="fill" className="text-accent" aria-hidden />
        <p className="text-body font-semibold text-on-media">Couldn't start a watch</p>
        <p className="max-w-prose text-callout text-on-media/80">{monitorError}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button size="sm" full={false} onClick={() => setMonitorAttempt((n) => n + 1)}>
            Try again
          </Button>
          {mode === 'live' && (
            <Button size="sm" variant="secondary" full={false} onClick={() => setMode('demo')}>
              Use demo samples
            </Button>
          )}
        </div>
      </div>
    )
  } else if (!monitorReady) {
    cover = (
      <div role="status" className="flex flex-col items-center gap-3">
        <CircleNotch size={28} className="animate-spin text-on-media/80" aria-hidden />
        <p className="text-callout text-on-media/80">Connecting to the server…</p>
      </div>
    )
  } else if (mode === 'live' && !still) {
    if (!watching) {
      cover = (
        <div className="flex flex-col items-center gap-2">
          <VideoCameraSlash size={32} className="text-on-media/80" aria-hidden />
          <p className="text-body font-semibold text-on-media">Watching is stopped</p>
          <p className="max-w-prose text-callout text-on-media/80">
            The camera is off and no frames are sent. Tap Watch below to start again.
          </p>
        </div>
      )
    } else if (cam.error && camProblem) {
      const canRetry = camProblem === 'denied' || camProblem === 'busy' || camProblem === 'other'
      cover = (
        <div role="alert" className="flex flex-col items-center gap-3">
          <VideoCameraSlash size={32} className="text-accent" aria-hidden />
          <p className="text-body font-semibold text-on-media">{CAM_TITLE[camProblem]}</p>
          <p className="max-w-prose text-callout text-on-media/80">{cam.error}</p>
          <div className="flex flex-wrap justify-center gap-2">
            {canRetry && (
              <Button size="sm" full={false} onClick={cam.retry}>
                Retry
              </Button>
            )}
            <Button size="sm" variant="secondary" full={false} onClick={() => setMode('demo')}>
              Use demo samples instead
            </Button>
          </div>
        </div>
      )
    } else if (cam.starting || !cam.stream) {
      cover = (
        <div role="status" className="flex flex-col items-center gap-3">
          <Camera size={32} className="text-on-media/80" aria-hidden />
          <p className="text-callout text-on-media/80">Starting the camera…</p>
        </div>
      )
    }
  } else if (mode === 'demo' && !feedStill) {
    cover = (
      <div className="flex flex-col items-center gap-2">
        <Images size={32} className="text-on-media/80" aria-hidden />
        <p className="text-body font-semibold text-on-media">Pick a sample photo</p>
        <p className="max-w-prose text-callout text-on-media/80">
          Tap one of the photos below. It goes through the same pipeline as a camera frame.
        </p>
      </div>
    )
  }

  // HUD, line 1: the live tag, and the asset (a button: it opens the picker)
  const liveTag =
    mode === 'live'
      ? still
        ? still.tag
        : !watching
          ? 'STOPPED'
          : streaming
            ? 'LIVE'
            : 'STARTING'
      : feedStill?.tag ?? 'DEMO'
  const dotLive = liveTag === 'LIVE'

  // HUD, line 3: the quiet status of the last frame
  let status: string | null = null
  if (gradeStale) status = 'Grade unavailable: last one kept'
  else if (mode === 'live' && lastFrame?.kind === 'same') status = 'Same view as last frame: not sent'
  else if (mode === 'live' && lastFrame?.kind === 'server-skip') status = shortSkip(lastFrame.reason)
  else if (mode === 'live' && lastFrame?.kind === 'error') status = "Frame didn't reach the server"

  const topLeft = (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        <HudChip>
          <span
            aria-hidden
            className={cn(
              'size-2 rounded-full',
              dotLive ? 'bg-destructive' : liveTag === 'STOPPED' ? 'bg-on-media/50' : 'bg-accent',
              dotLive && !reduce && 'animate-pulsedot',
            )}
          />
          {liveTag}
        </HudChip>
        <button
          type="button"
          onClick={() => setAssetOpen(true)}
          aria-label={`Watching a ${ASSET_LABEL[assetType].toLowerCase()}. Change what the camera is looking at`}
          className="-my-2 inline-flex min-h-tap items-center rounded-full outline-none press focus-ring-media"
        >
          <HudChip>
            {ASSET_LABEL[assetType]}
            <CaretDown size={12} weight="bold" aria-hidden />
          </HudChip>
        </button>
      </div>
      {analysing ? (
        <HudChip tone="yellow">ANALYSING…</HudChip>
      ) : mode === 'live' && nextFrameIn !== null ? (
        <HudChip>Next frame in {nextFrameIn} s</HudChip>
      ) : mode === 'demo' && monitor ? (
        <HudChip>{plural(monitor.grades_run, 'grade')} run</HudChip>
      ) : null}
      {!analysing && status && <HudChip wrap className="font-normal">{status}</HudChip>}
    </>
  )

  const simNowText = clock.simNow ? simStamp(clock.simNow.toISOString()) : 'Reading the clock…'
  const paused = clock.clock?.paused ?? false
  const topRight = (
    <button
      type="button"
      onClick={() => setClockOpen(true)}
      aria-label={`Sim clock: ${simNowText}, ${paused ? 'paused' : speedShort(clock.clock?.speed ?? 1)}. Change`}
      className="flex min-h-tap flex-col items-end justify-center rounded-md bg-media/75 px-2.5 py-1 text-right outline-none press focus-ring-media"
    >
      <span className="num text-caption text-on-media">{simNowText}</span>
      <span className="inline-flex items-center gap-1 text-caption font-normal text-on-media/80">
        {paused ? <Pause size={12} weight="fill" aria-hidden /> : <FastForward size={12} weight="fill" aria-hidden />}
        {paused ? 'Sim clock paused' : `Sim clock · ${speedShort(clock.clock?.speed ?? 1)}`}
      </span>
    </button>
  )

  let bottomRight: ReactNode = null
  if (mode === 'live' && still) {
    bottomRight = (
      <button
        type="button"
        onClick={() => setStill(null)}
        className="inline-flex min-h-tap items-center gap-1.5 rounded-full bg-media/75 px-3 text-body font-semibold text-on-media outline-none press focus-ring-media"
      >
        <X size={16} aria-hidden />
        Back to live view
      </button>
    )
  } else if (streaming) {
    // Always offered while the camera runs. enumerateDevices() under-reports on
    // plenty of phones — it hides cameras until permission is granted, and some
    // browsers list the front and back lenses as one device — so gating the
    // button on it left people with no way to reach the back camera, which is
    // the one that matters for pointing at a road.
    bottomRight = (
      <IconButton
        tone="media"
        label={cam.facing === 'user' ? 'Use the back camera' : 'Use the front camera'}
        onClick={() => {
          haptic(8)
          cam.flip()
        }}
      >
        <CameraRotate size={22} aria-hidden />
      </IconButton>
    )
  }

  let pinned: ReactNode = null
  if (!analysing && still?.tag === 'PROOF' && proof) {
    pinned = (
      <HudChip>
        {proof.passed ? <SealCheck size={14} weight="fill" aria-hidden /> : <XCircle size={14} weight="fill" aria-hidden />}
        {proof.passed ? 'Repair verified' : 'Repair not verified'}
      </HudChip>
    )
  } else if (!analysing && pinnedResult) {
    if (pinnedResult.kind === 'grade') {
      const g = pinnedResult.grader
      pinned =
        g.damage_type === 'none' ? (
          <SeverityBadge severity={null} size="sm" />
        ) : (
          <>
            <SeverityBadge severity={g.severity} size="sm" />
            <HudChip>
              {DAMAGE_LABEL[g.damage_type]} · {Math.round(g.confidence * 100)}% sure
            </HudChip>
          </>
        )
    } else {
      const s = pinnedResult.screener
      pinned = s.damage_present ? (
        <>
          <HudChip>{DAMAGE_LABEL[s.damage_type]} seen</HudChip>
          {severity && <SeverityBadge severity={severity} size="sm" />}
        </>
      ) : (
        <SeverityBadge severity={null} size="sm" />
      )
    }
  }

  /* -------------------------------------------------- the pipeline strip */

  const models = config?.models
  const fromPhoto = lastSource === 'sample' || lastSource === 'photo'
  const gradeBusy = !!busySample || photoBusy

  const frameStep = ((): PipelineStep => {
    const sub =
      mode === 'live'
        ? `One every ${Math.round(intervalMs / 1000)} s, 512 px`
        : 'Bundled sample photos'
    if (lastSource === 'sample' || (mode === 'demo' && busySample)) {
      const s = samples.find((x) => x.id === (busySample ?? still?.sampleId))
      return { key: 'frame', name: 'Photo', sub, state: gradeBusy ? 'working' : 'done', value: s ? `Sample ${s.step}` : 'Sample' }
    }
    if (lastSource === 'photo') {
      return { key: 'frame', name: 'Photo', sub: 'Your full photo, up to 1092 px', state: photoBusy ? 'working' : 'done', value: 'Full photo sent' }
    }
    if (mode === 'live' && frameBusy) return { key: 'frame', name: 'Frame', sub, state: 'working', value: 'Sending…' }
    switch (lastFrame?.kind) {
      case 'sent':
        return { key: 'frame', name: 'Frame', sub, state: 'done', value: 'Sent to the screener' }
      case 'same':
        return { key: 'frame', name: 'Frame', sub, state: 'skipped', value: 'Same view as last frame: not sent' }
      case 'server-skip':
        return {
          key: 'frame',
          name: 'Frame',
          sub,
          state: /no ai key/i.test(lastFrame.reason ?? '') ? 'warn' : 'skipped',
          value: lastFrame.reason ?? 'Skipped',
        }
      case 'error':
        return { key: 'frame', name: 'Frame', sub, state: 'warn', value: "Didn't reach the server. Trying the next one." }
      default:
        return {
          key: 'frame',
          name: mode === 'live' ? 'Frame' : 'Photo',
          sub,
          state: 'idle',
          value: mode === 'live' ? 'Waiting for the first frame' : 'Pick a sample',
        }
    }
  })()

  const screenerStep = ((): PipelineStep => {
    const sub = models?.screener ?? 'The cheap model'
    const base = { key: 'screener', name: 'Screener', sub }
    if (fromPhoto || (mode === 'demo' && !screener)) {
      return { ...base, state: 'skipped', value: 'Not needed: photos go straight to the grader' }
    }
    if (mode === 'live' && frameBusy) return { ...base, state: 'working', value: 'Looking…' }
    if (lastFrame?.kind === 'same') return { ...base, state: 'skipped', value: 'Not run: nothing changed' }
    if (!screener) return { ...base, state: 'idle', value: 'Checks every frame that is sent' }
    const cached = lastFrame?.kind === 'server-skip'
    return {
      ...base,
      state: 'done',
      value: (
        <>
          <span className="font-semibold">
            {screener.damage_present ? `${DAMAGE_LABEL[screener.damage_type]} seen` : 'No damage'}
          </span>
          <span>
            {plural(screener.heavy_vehicle_count, 'heavy vehicle')}
            {cached ? ' · cached' : ''}
          </span>
        </>
      ),
    }
  })()

  const graderStep = ((): PipelineStep => {
    const sub = models?.grader ?? 'The expensive model'
    const base = { key: 'grader', name: 'Grader', sub }
    if (gradeBusy) return { ...base, state: 'working', value: 'Measuring…' }
    const last = shownGrader ? (
      <>
        {shownGrader.damage_type === 'none' ? (
          <span className="font-semibold">No damage</span>
        ) : (
          <SeverityBadge severity={shownGrader.severity} size="sm" />
        )}
        <span>
          {Math.round(shownGrader.confidence * 100)}% sure
          {shownGradedAt ? ` · ${timeAgo(shownGradedAt)}` : ''}
        </span>
      </>
    ) : null
    if (gradeStale) {
      return {
        ...base,
        state: 'warn',
        value: (
          <>
            <span>No answer this time</span>
            {last ?? <span>No earlier grade</span>}
          </>
        ),
      }
    }
    if (lastSource === 'frame' && lastFrame?.kind === 'sent' && screener && !screener.damage_present) {
      return { ...base, state: 'skipped', value: last ?? 'Not needed: no damage seen' }
    }
    if (lastSource === 'frame' && gradeNote) {
      return {
        ...base,
        state: 'skipped',
        value: (
          <>
            <span>{gradeNote}</span>
            {last}
          </>
        ),
      }
    }
    if (last) return { ...base, state: 'done', value: last }
    return { ...base, state: 'idle', value: 'Runs only when damage is seen' }
  })()

  const rulesStep = ((): PipelineStep => {
    const base = { key: 'rules', name: 'Rules engine', sub: 'Our code, not AI' }
    if (gradeBusy) return { ...base, state: 'idle', value: 'Waiting for the grade' }
    if (!estimate) return { ...base, state: 'idle', value: 'Turns a grade into a window' }
    if (estimate.log_only) return { ...base, state: 'done', value: 'Logged only: no alert' }
    return {
      ...base,
      state: 'done',
      value: (
        <>
          <span className="font-semibold">
            {estimate.window_min_days}–{plural(estimate.window_max_days, 'day')}
          </span>
          <span>an estimate</span>
        </>
      ),
    }
  })()

  const pipelineNote = (
    <>
      The yellow corners frame the whole picture the AI looked at. The models describe the damage;
      they do not say where in the picture it is.
      {models && !models.available && (
        <span className="mt-1 flex items-center gap-1.5 font-semibold text-on-media">
          <WarningCircle size={16} weight="fill" className="shrink-0 text-accent" aria-hidden />
          The server has no AI key, so nothing is analysed.
        </span>
      )}
    </>
  )

  const pipelineFooter =
    mode === 'live' ? (
      <p className="num text-caption text-on-media/80">
        {frameCostStory(sampler)}
        {monitor ? ` · ${plural(monitor.frames_screened, 'frame')} screened on this watch` : ''}
      </p>
    ) : (
      <p className="num text-caption text-on-media/80">
        Samples skip the screener and go straight to the grader.
        {monitor ? ` ${plural(monitor.grades_run, 'grade')} run on this watch.` : ''}
      </p>
    )

  const dashboardTo = monitorId ? `${home}/watch/${monitorId}` : null

  /* -------------------------------------------------------------- render */

  return (
    <Screen className="bg-background">
      {/* screen-reader announcements */}
      <p className="sr-only" aria-live="polite" aria-atomic>
        {said}
      </p>
      <p className="sr-only" role="alert" aria-atomic>
        {urgent}
      </p>

      {/* Hidden inputs: the phone's own camera UI is better than anything we
          could build, so the buttons just open it. */}
      <input
        ref={photoInput}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          void sendPhoto(f)
        }}
      />
      <input
        ref={proofInput}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          void sendProof(f)
        }}
      />

      {/* =============================================== the console (media) */}
      <div className="bg-media pb-4 text-on-media">
        <header className="flex items-center gap-2 px-3 pb-2 safe-top">
          <IconButton tone="media" label="Go back" onClick={() => navigate(home)}>
            <CaretLeft size={24} weight="bold" aria-hidden />
          </IconButton>
          <h1 className="min-w-0 flex-1 truncate text-heading text-on-media outline-none">Live watch</h1>
          {dashboardTo && (
            <Link
              to={dashboardTo}
              className="inline-flex min-h-tap shrink-0 items-center gap-1.5 rounded-full bg-on-media/10 px-3.5 text-body font-semibold text-on-media outline-none press focus-ring-media hover:bg-on-media/20"
            >
              <ChartBar size={18} aria-hidden />
              Dashboard
            </Link>
          )}
        </header>

        <CameraPane
          label={mode === 'live' ? 'Camera feed' : 'Sample photo feed'}
          showVideo={cameraOn && !cam.error}
          videoRef={cam.videoRef}
          facing={cam.facing}
          image={feedStill}
          cover={cover}
          analysing={analysing}
          reduceMotion={reduce}
          pinned={pinned}
          topLeft={topLeft}
          topRight={topRight}
          bottomRight={bottomRight}
        />

        {mode === 'demo' && (
          <SampleStrip
            samples={samples}
            loading={!config && !configError}
            error={configError}
            onRetry={() => void loadConfig()}
            onPick={(s) => void (s.role === 'after' ? sendSampleProof(s) : pickSample(s))}
            busyId={busySample}
            currentId={still?.sampleId ?? null}
            disabled={!monitorReady || !!busySample || proofBusy}
          />
        )}

        <PipelineStrip
          steps={[frameStep, screenerStep, graderStep, rulesStep]}
          resultKey={resultKey}
          note={pipelineNote}
          footer={pipelineFooter}
        />
      </div>

      {/* ===================================================== paper section */}
      <div className="relative -mt-4 space-y-8 rounded-t-xl bg-background px-screen pb-8 pt-6">
        <section aria-labelledby="window-title">
          <SectionTitle id="window-title">Repair window</SectionTitle>
          <EstimateCard
            estimate={estimate}
            severity={severity}
            simNow={clock.simNow}
            detectedAt={monitor?.detected_sim_at ?? null}
            alerts={alerts}
            grader={shownGrader}
            loading={!monitor && !monitorError}
          />
        </section>

        <section aria-labelledby="alerts-title">
          <SectionTitle id="alerts-title">Alerts to the official</SectionTitle>
          {detailError && !detail ? (
            <ErrorState
              compact
              title="Couldn't load the alerts"
              body="Check your connection. We'll keep trying."
              onRetry={() => monitorId && void loadDetail(monitorId)}
            />
          ) : !detail && !monitorError ? (
            <LoadingGroup label="Loading the alerts" className="space-y-2">
              <Skeleton className="h-14 w-full bg-card" />
              <Skeleton className="h-14 w-full bg-card" />
            </LoadingGroup>
          ) : (
            <NotificationLog
              compact
              limit={4}
              alerts={alerts}
              simNow={clock.simNow}
              emptyHint={
                mode === 'demo'
                  ? 'No alerts yet. Grade a sample, and the first one goes out straight away. Reminders follow as the sim clock runs.'
                  : 'No alerts yet. They go out when damage is graded, and as the sim clock reaches each reminder.'
              }
            />
          )}
          {dashboardTo && (
            <Link
              to={dashboardTo}
              className="mt-2 inline-flex min-h-tap items-center gap-1.5 rounded-sm font-semibold text-foreground outline-none press focus-ring hover:underline"
            >
              The full schedule and log
              <ArrowRight size={16} aria-hidden />
            </Link>
          )}
        </section>

        <section ref={proofSection} aria-labelledby="proof-title" className="scroll-mt-4">
          <SectionTitle id="proof-title">Repair proof</SectionTitle>
          <p className="mb-4 max-w-prose text-callout text-muted-foreground">
            Reminders stop only when a repair photo passes a before/after check against the damage
            photo.
            {mode === 'demo' && ' In the demo, tap a Proof sample above.'}
          </p>

          <div className="space-y-3">
            {proofBusy && proofPending && <ProofChecking before={proofPending.before} after={proofPending.after} />}
            {!proofBusy && proofError && (
              <ErrorState compact title="The repair check didn't run" body={proofError} />
            )}
            {!proofBusy && proof && <ProofVerdict outcome={proof} />}
          </div>

          <Button
            variant="secondary"
            className="mt-4"
            icon={<UploadSimple size={20} aria-hidden />}
            onClick={() => {
              haptic(10)
              proofInput.current?.click()
            }}
            loading={proofBusy}
            disabled={!monitorReady}
          >
            Upload a repair photo
          </Button>
        </section>

        {dashboardTo && (
          <LinkButton to={dashboardTo} variant="quiet" icon={<ChartBar size={20} aria-hidden />}>
            Open the monitoring dashboard
          </LinkButton>
        )}
      </div>

      {/* ================================================ the dock (sticky) */}
      <div className="sticky bottom-0 z-sticky mt-auto rounded-t-xl bg-media px-screen pt-3 text-on-media shadow-overlay safe-bottom">
        <div className="grid grid-cols-3 items-center">
          {/* live <-> demo */}
          <div role="group" aria-label="What to watch" className="flex justify-self-start rounded-full bg-on-media/10 p-1">
            {(['live', 'demo'] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => {
                  haptic(8)
                  setMode(m)
                }}
                className={cn(
                  'min-h-tap min-w-tap rounded-full px-3 text-caption outline-none transition-colors duration-fast ease-out focus-ring-media',
                  mode === m ? 'bg-on-media text-media' : 'text-on-media hover:bg-on-media/10',
                )}
              >
                {m === 'live' ? 'Live' : 'Demo'}
              </button>
            ))}
          </div>

          {/* the shutter: a full photo, always graded */}
          <div className="justify-self-center">
            <button
              type="button"
              aria-label="Take a full photo"
              aria-describedby="shutter-hint"
              aria-busy={photoBusy || undefined}
              disabled={!monitorReady || photoBusy}
              onClick={() => {
                haptic(10)
                photoInput.current?.click()
              }}
              className="grid size-16 place-items-center rounded-full border-4 border-on-media outline-none press focus-ring-media disabled:border-on-media/40"
            >
              <span
                className={cn(
                  'grid size-12 place-items-center rounded-full text-media',
                  !monitorReady ? 'bg-on-media/40' : 'bg-on-media',
                )}
              >
                {photoBusy ? (
                  <CircleNotch size={24} className="animate-spin" aria-hidden />
                ) : (
                  <Camera size={24} weight="fill" aria-hidden />
                )}
              </span>
            </button>
            <span id="shutter-hint" className="sr-only">
              Opens your camera. A full photo always goes to the grader.
            </span>
          </div>

          {/* live: camera on/off. demo: the sim clock on/off. */}
          <div className="justify-self-end">
            {mode === 'live' ? (
              <button
                type="button"
                aria-pressed={watching}
                onClick={() => {
                  haptic(8)
                  setWatching((w) => !w)
                }}
                className={cn(
                  'inline-flex min-h-tap items-center gap-1.5 rounded-full px-3.5 text-caption outline-none transition-colors duration-fast ease-out press focus-ring-media',
                  watching ? 'bg-on-media text-media' : 'bg-on-media/10 text-on-media',
                )}
              >
                {watching ? (
                  <VideoCamera size={18} weight="fill" aria-hidden />
                ) : (
                  <VideoCameraSlash size={18} aria-hidden />
                )}
                Watch
              </button>
            ) : (
              <button
                type="button"
                aria-pressed={!paused}
                disabled={!clock.clock}
                onClick={() => {
                  haptic(8)
                  void clock.setPaused(!paused)
                }}
                className={cn(
                  'inline-flex min-h-tap items-center gap-1.5 rounded-full px-3.5 text-caption outline-none transition-colors duration-fast ease-out press focus-ring-media',
                  !paused ? 'bg-on-media text-media' : 'bg-on-media/10 text-on-media',
                )}
              >
                {paused ? <Play size={18} weight="fill" aria-hidden /> : <Pause size={18} weight="fill" aria-hidden />}
                Clock
                <span className="sr-only">running</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ================================================= sheets */}
      <Sheet
        open={assetOpen}
        onOpenChange={setAssetOpen}
        title="What is the camera looking at?"
        description="The rules engine needs this: the same crack ages differently on a bridge and on a wall."
      >
        <div className="flex flex-wrap gap-2 px-screen pb-2 pt-2">
          {(config?.asset_types?.length ? config.asset_types : ASSET_ORDER).map((a) => (
            <Chip
              key={a}
              active={assetType === a}
              onClick={() => {
                haptic(6)
                setAssetType(a)
                setAssetOpen(false)
              }}
            >
              {ASSET_LABEL[a]}
            </Chip>
          ))}
        </div>
        <p className="px-screen pb-2 pt-3 text-callout text-muted-foreground">
          Changing it starts a separate watch, so one spot is never mislabelled.
        </p>
      </Sheet>

      <ClockSheet
        open={clockOpen}
        onOpenChange={setClockOpen}
        clock={clock}
        speeds={speeds}
        onTick={() => void tick()}
        ticking={ticking}
      />
    </Screen>
  )
}
