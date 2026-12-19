/**
 * The monitoring dashboard. Routes: /app/watch/:id and /official/watch/:id
 * (with no id it falls back to the owner's most recent monitor).
 *
 * Read top to bottom, this is the story of one watched spot, most important
 * first:
 *
 *   how bad, and how long we think it has  ->  the numbers  ->  the last frame
 *   ->  what the AI measured  ->  the repair check  ->  the reminders that will
 *   go out  ->  what already went
 *
 * Anchor chips under the summary jump straight to the window, the reminders
 * and the log, because on a phone they are a long scroll apart.
 *
 * This screen does NOT open the camera. The watch screen owns the camera and
 * the frame sampler; opening a second one here doubled the frames and popped
 * a permission prompt. "Resume" takes you back to the console in the right
 * mode instead.
 *
 * On live updates: the app's `useRealtime` hook only accepts the three original
 * tables, so this screen polls `GET /monitors/{id}` every 3 seconds while it is
 * open. Swapping that for a realtime subscription is a one-function change; see
 * POLL_MS below.
 */

import { ArrowClockwise, Ruler, VideoCamera } from '@phosphor-icons/react'
import { useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'

import {
  Button,
  Chip,
  EmptyState,
  ErrorState,
  LinkButton,
  LoadingGroup,
  SectionTitle,
  Skeleton,
} from '../../components/monitor/ui'
import { CctvIdleIllustration } from '../../components/illustrations'
import { EstimateCard } from '../../components/monitor/EstimateCard'
import { NotificationLog, sentAlerts } from '../../components/monitor/NotificationLog'
import { ProofVerdict } from '../../components/monitor/ProofPanel'
import { ReminderTimeline } from '../../components/monitor/ReminderTimeline'
import { SeverityBadge } from '../../components/monitor/SeverityBadge'
import { FlowHeader } from '../../components/citizen/blocks'
import { Screen } from '../../components/shell'
import { ApiError } from '../../lib/api'
import {
  ASSET_LABEL,
  DAMAGE_LABEL,
  monitoringApi,
  simStamp,
  type MonitorAlert,
  type MonitorDetail,
  type MonitorStatus,
  type Observation,
} from '../../lib/monitoring'
import { useSimClock } from '../../lib/simClock'
import { useAuth } from '../../lib/store'
import { haptic, timeAgo } from '../../lib/ui'

/** Real milliseconds between refreshes. Swap this screen to realtime by
 *  deleting the interval in the effect below. */
const POLL_MS = 3000

const STATUS_WORD: Record<MonitorStatus, string> = {
  watching: 'Watching',
  alerted: 'Official alerted',
  paused: 'Paused',
  repaired: 'Repaired',
  closed: 'Closed',
}

const SOURCE_WORD: Record<Observation['source'], string> = {
  screener: 'Camera frame',
  grader: 'Camera frame, graded',
  upload: 'Full photo',
  sample: 'Demo sample',
  proof: 'Repair photo',
}

const DAMAGE_SOURCES = new Set(['grader', 'upload', 'sample'])

/** Plain sentences only; never a raw server exception. */
function errorText(err: unknown, fallback: string): string {
  if (err instanceof ApiError && [0, 404, 409].includes(err.status) && err.message) return err.message
  return fallback
}

export function MonitorDashboard() {
  // Same screen for a resident (/app) and the area official (/official).
  const home = useAuth().role === 'official' ? '/official' : '/app'
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const clock = useSimClock()
  const reduce = useReducedMotion() ?? false

  const [detail, setDetail] = useState<MonitorDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [nothingWatched, setNothingWatched] = useState(false)
  const [checking, setChecking] = useState(false)
  const [retrying, setRetrying] = useState(false)

  // The id we actually poll: the route's, or the newest monitor we can find.
  const [resolvedId, setResolvedId] = useState<string | null>(id ?? null)
  const [resolveAttempt, setResolveAttempt] = useState(0)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  /* ----------------------------------------- which monitor are we showing */

  useEffect(() => {
    if (id) {
      setResolvedId(id)
      return
    }
    // No id in the URL: fall back to the owner's most recent monitor.
    void (async () => {
      try {
        const mine = await monitoringApi.monitors()
        if (!alive.current) return
        const newest = [...mine].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))[0]
        if (newest) setResolvedId(newest.id)
        else {
          setLoading(false)
          setNothingWatched(true)
        }
      } catch (err) {
        if (!alive.current) return
        setLoading(false)
        setError(errorText(err, 'Your watched spots could not be read. Check your connection and try again.'))
      }
    })()
  }, [id, resolveAttempt])

  /* ------------------------------------------------------- the polling */

  const load = useCallback(async (monitorId: string) => {
    try {
      const next = await monitoringApi.monitor(monitorId)
      if (!alive.current) return
      setDetail(next)
      setError(null)
    } catch (err) {
      if (!alive.current) return
      setError(errorText(err, 'This watched spot could not be read. Check your connection and try again.'))
    } finally {
      if (alive.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!resolvedId) return
    void load(resolvedId)
    const timer = window.setInterval(() => void load(resolvedId), POLL_MS)
    return () => window.clearInterval(timer)
  }, [resolvedId, load])

  const retry = useCallback(async () => {
    setRetrying(true)
    setLoading(true)
    if (resolvedId) await load(resolvedId)
    else setResolveAttempt((n) => n + 1)
    if (alive.current) setRetrying(false)
  }, [load, resolvedId])

  /* --------------------------------------------------------- derivations */

  const monitor = detail?.monitor ?? null
  const alerts: MonitorAlert[] = useMemo(() => detail?.alerts ?? [], [detail])
  const sentCount = useMemo(() => sentAlerts(alerts).length, [alerts])

  // Newest first.
  const observations = useMemo(() => {
    const obs = detail?.observations ?? []
    return [...obs].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
  }, [detail])

  const lastGraded = useMemo(() => observations.find((o) => o.grader) ?? null, [observations])
  const lastImage = useMemo(() => observations.find((o) => o.image_url) ?? null, [observations])

  // The newest repair check, and the damage photo it was compared against
  // (the newest damage photo taken before it, as the server chooses it).
  const lastProof = useMemo(() => {
    const i = observations.findIndex((o) => o.source === 'proof' && o.verification)
    if (i === -1) return null
    const p = observations[i]
    const before = observations.slice(i + 1).find((o) => DAMAGE_SOURCES.has(o.source) && o.image_url)
    // The server decides pass/fail (it also needs enough confidence) and books
    // a "repaired" or "verification_failed" alert against this observation.
    const linked = alerts.find(
      (a) => a.observation_id === p.id && (a.kind === 'repaired' || a.kind === 'verification_failed'),
    )
    return {
      verification: p.verification,
      passed: linked
        ? linked.kind === 'repaired'
        : !!p.verification && p.verification.same_location && p.verification.repaired,
      before: before?.image_url ?? null,
      after: p.image_url,
      at: p.sim_time,
    }
  }, [observations, alerts])

  const checkNow = useCallback(async () => {
    setChecking(true)
    try {
      const res = await monitoringApi.tick()
      await clock.refresh()
      if (resolvedId) await load(resolvedId)
      toast.success(res.sent.length ? `${res.sent.length} alert${res.sent.length === 1 ? '' : 's'} sent` : 'Nothing is due on the clock yet')
    } catch (err) {
      toast.error(errorText(err, 'The check could not run. Try again.'))
    } finally {
      if (alive.current) setChecking(false)
    }
  }, [clock, load, resolvedId])

  /* --------------------------------------------------------- anchors */

  const windowRef = useRef<HTMLElement>(null)
  const remindersRef = useRef<HTMLElement>(null)
  const logRef = useRef<HTMLElement>(null)
  const jump = (ref: RefObject<HTMLElement>) => {
    const el = ref.current
    if (!el) return
    haptic(6)
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    el.focus({ preventScroll: true })
  }

  /* ------------------------------------------------------------- render */

  const grader = lastGraded?.grader ?? null
  const watchHref = `${home}/watch?mode=${monitor?.mode ?? 'live'}${
    monitor ? `&asset=${monitor.asset_type}` : ''
  }`

  let body: ReactNode
  if (nothingWatched) {
    body = (
      <EmptyState
        illustration={<CctvIdleIllustration />}
        title="Nothing is being watched yet"
        body="Start a live watch, or run the demo with sample photos. The dashboard fills in as soon as something is analysed."
        action={
          <LinkButton to={`${home}/watch?mode=demo`} icon={<VideoCamera size={20} aria-hidden />}>
            Start a watch
          </LinkButton>
        }
      />
    )
  } else if (error && !detail && !loading) {
    body = <ErrorState title="Couldn't load this watch" body={error} onRetry={() => void retry()} retrying={retrying} />
  } else if (!detail) {
    body = <DashboardSkeleton />
  } else {
    body = (
      <div className="space-y-8">
        {error && (
          <ErrorState
            compact
            title="Live updates paused"
            body="The last refresh failed. Showing what we had; we'll keep trying."
            onRetry={() => void retry()}
            retrying={retrying}
          />
        )}

        {/* ------------------------------------------------- the summary */}
        <div>
          {monitor && (
            <p className="mb-2 text-title text-foreground">{monitor.label || ASSET_LABEL[monitor.asset_type]}</p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={monitor?.severity ?? null} />
            {monitor && (
              <span className="inline-flex h-8 items-center rounded-full bg-card px-3 text-callout font-medium text-foreground">
                {STATUS_WORD[monitor.status]}
              </span>
            )}
          </div>
          {monitor && (
            <p className="mt-2 text-callout text-muted-foreground">
              {ASSET_LABEL[monitor.asset_type]} · {monitor.mode === 'demo' ? 'Demo' : 'Live camera'} · watching since{' '}
              <span className="num">
                {new Date(monitor.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
              </span>
            </p>
          )}
          <nav aria-label="Jump to" className="-mx-screen mt-4 flex gap-2 overflow-x-auto px-screen no-scrollbar">
            <Chip onClick={() => jump(windowRef)}>Repair window</Chip>
            <Chip onClick={() => jump(remindersRef)}>Reminders</Chip>
            <Chip onClick={() => jump(logRef)}>Sent log</Chip>
          </nav>
          {monitor && (
            <Button
              variant="secondary"
              className="mt-3"
              onClick={() => {
                haptic(8)
                void checkNow()
              }}
              loading={checking}
              icon={<ArrowClockwise size={18} aria-hidden />}
            >
              Send what's due
            </Button>
          )}
        </div>

        {/* -------------------------------------- the window and countdowns */}
        <section ref={windowRef} tabIndex={-1} aria-labelledby="dash-window" className="scroll-mt-20 outline-none">
          <SectionTitle id="dash-window">Repair window</SectionTitle>
          <EstimateCard
            estimate={monitor?.estimate ?? null}
            severity={monitor?.severity ?? null}
            simNow={clock.simNow}
            detectedAt={monitor?.detected_sim_at ?? null}
            alerts={alerts}
            grader={grader}
          />
        </section>

        {/* ------------------------------------------------- the numbers */}
        <dl className="rounded-lg bg-card grid grid-cols-3 divide-x divide-border">
          <Stat label="Frames screened" value={monitor?.frames_screened ?? 0} />
          <Stat label="Grades run" value={monitor?.grades_run ?? 0} />
          <Stat label="Alerts sent" value={sentCount} />
        </dl>

        {/* --------------------------------------------- the last frame */}
        <section aria-labelledby="dash-frame">
          <SectionTitle id="dash-frame">Last frame</SectionTitle>
          {lastImage?.image_url ? (
            <figure>
              <img
                src={lastImage.image_url}
                alt={`The last picture the AI looked at: ${SOURCE_WORD[lastImage.source].toLowerCase()}`}
                className="aspect-photo w-full rounded-lg bg-media object-contain"
              />
              <figcaption className="mt-2 text-caption text-muted-foreground">
                {SOURCE_WORD[lastImage.source]} ·{' '}
                <span className="num">{simStamp(lastImage.sim_time)}</span> on the sim clock
              </figcaption>
            </figure>
          ) : (
            <div className="grid aspect-photo place-items-center rounded-lg bg-media px-8 text-center">
              <p className="text-callout text-on-media/80">No picture yet. The camera has not sent a frame with damage in it.</p>
            </div>
          )}
          <LinkButton
            to={watchHref}
            variant="secondary"
            className="mt-3"
            icon={<VideoCamera size={20} aria-hidden />}
          >
            {monitor?.mode === 'demo' ? 'Back to the demo console' : 'Resume the live watch'}
          </LinkButton>
        </section>

        {/* --------------------------------------- what the AI measured */}
        <section aria-labelledby="dash-analysis">
          <SectionTitle id="dash-analysis">Latest analysis</SectionTitle>
          {grader ? (
            <div className="rounded-lg bg-card p-4">
              <p className="text-caption text-muted-foreground">
                Measured by the grader{lastGraded ? ` ${timeAgo(lastGraded.created_at)}` : ''},{' '}
                <span className="num">{Math.round(grader.confidence * 100)}%</span> confident
              </p>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
                <Fact label="What it is" value={ASSET_LABEL[grader.asset_type]} />
                <Fact label="What is wrong" value={DAMAGE_LABEL[grader.damage_type]} />
                <Fact label="How long" value={grader.est_length_cm === null ? 'Not measurable' : `${grader.est_length_cm} cm`} />
                <Fact label="How wide" value={grader.est_width_mm === null ? 'Not measurable' : `${grader.est_width_mm} mm`} />
                <Fact label="Spreading" value={grader.spreading_signs ? 'Yes' : 'No sign of it'} />
                <Fact label="Water on it" value={grader.water_present ? 'Yes' : 'No'} />
              </dl>

              {/* The honesty caveat the contract insists on (section 4.2). */}
              {!grader.size_reference_available && (
                <p className="mt-4 flex items-start gap-2 rounded-md bg-muted p-3 text-callout text-muted-foreground">
                  <Ruler size={18} className="mt-0.5 shrink-0" aria-hidden />
                  <span>Sizes are a guess: nothing of known size, like a kerb or a coin, was in view.</span>
                </p>
              )}

              {grader.reasons.length > 0 && (
                <ul className="mt-4 list-disc space-y-1.5 border-t border-border pl-5 pt-3 text-callout text-muted-foreground">
                  {grader.reasons.map((r, i) => (
                    <li key={`${i}-${r.slice(0, 12)}`}>{r}</li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-border-strong bg-card p-4 text-callout text-muted-foreground">
              Nothing has been graded yet. The expensive model only runs once the cheap one finds damage,
              or when you send a full photo or a sample.
            </p>
          )}
        </section>

        {/* ------------------------------------------- the repair check */}
        {lastProof && (
          <section aria-labelledby="dash-proof">
            <SectionTitle id="dash-proof">Repair check</SectionTitle>
            <ProofVerdict outcome={lastProof} />
            <p className="num mt-2 text-caption text-muted-foreground">Checked {simStamp(lastProof.at)} on the sim clock</p>
          </section>
        )}

        {/* ------------------------------------------- what will go out */}
        <section ref={remindersRef} tabIndex={-1} aria-labelledby="dash-reminders" className="scroll-mt-20 outline-none">
          <SectionTitle id="dash-reminders">Reminder schedule</SectionTitle>
          <ReminderTimeline alerts={alerts} simNow={clock.simNow} />
        </section>

        {/* ----------------------------------------- what already went */}
        <section ref={logRef} tabIndex={-1} aria-labelledby="dash-log" className="scroll-mt-20 outline-none">
          <SectionTitle id="dash-log">Notifications sent</SectionTitle>
          <NotificationLog
            alerts={alerts}
            simNow={clock.simNow}
            emptyHint="Speed the sim clock up and the first reminder lands here within a few seconds."
          />
        </section>
      </div>
    )
  }

  return (
    <Screen className="bg-background">
      <FlowHeader title="Monitoring" onBack={() => navigate(watchHref)} />

      <div className="px-screen pb-10 pt-2">{body}</div>
    </Screen>
  )
}

/** One number in the stat strip. Value first visually, label first for readers. */
function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex min-w-0 flex-col-reverse justify-end gap-1 px-4 py-4">
      <dt className="text-caption text-muted-foreground">{label}</dt>
      <dd className="num truncate text-display text-foreground">{value.toLocaleString()}</dd>
    </div>
  )
}

/** One label-and-value pair in the analysis grid. */
function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-caption text-muted-foreground">{label}</dt>
      <dd className="num break-words text-body font-semibold text-foreground">{value}</dd>
    </div>
  )
}

/** Mirrors the loaded layout, so nothing jumps when the data lands. */
function DashboardSkeleton() {
  return (
    <LoadingGroup label="Loading this watch" className="space-y-8">
      <div className="space-y-3">
        <div className="flex gap-2">
          <Skeleton className="bg-card h-9 w-28 rounded-full" />
          <Skeleton className="bg-card h-9 w-32 rounded-full" />
        </div>
        <Skeleton className="bg-card h-4 w-3/5" />
        <div className="flex gap-2">
          <Skeleton className="bg-card h-11 w-32 rounded-full" />
          <Skeleton className="bg-card h-11 w-28 rounded-full" />
          <Skeleton className="bg-card h-11 w-24 rounded-full" />
        </div>
      </div>
      <div className="space-y-3">
        <Skeleton className="bg-card h-6 w-40" />
        <Skeleton className="bg-card h-56 w-full rounded-lg" />
      </div>
      <Skeleton className="bg-card h-20 w-full rounded-lg" />
      <div className="space-y-3">
        <Skeleton className="bg-card h-6 w-28" />
        <Skeleton className="bg-card aspect-photo w-full rounded-lg" />
      </div>
      <div className="space-y-3">
        <Skeleton className="bg-card h-6 w-36" />
        <Skeleton className="bg-card h-16 w-full" />
        <Skeleton className="bg-card h-16 w-full" />
      </div>
    </LoadingGroup>
  )
}
