/**
 * The monitoring dashboard. Route: /app/watch/:id (and /app/watch/ with no id,
 * which picks the owner's most recent monitor).
 *
 * Read top to bottom, this is the whole story of one watched spot:
 *
 *   the feed  ->  what the AI just measured  ->  how bad it is  ->  how long
 *   we think it has  ->  the reminders that will go out  ->  what already went
 *
 * It is stacked in one column because it is demoed on a phone.
 *
 * On live updates: the app's `useRealtime` hook only accepts the three original
 * tables (complaints / reports / status_events) and the brief says not to widen
 * it here. So this screen polls `GET /monitors/{id}` every 3 seconds while it
 * is open. Swapping that for a realtime subscription on `monitors`,
 * `observations` and `monitor_alerts` is a one-function change — see the
 * POLL_MS constant below.
 */

import { ArrowClockwise, Ruler } from '@phosphor-icons/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'

import { Chip, SectionTitle, Skeleton, StatCard } from '../../components/bits'
import { CameraPane } from '../../components/monitor/CameraPane'
import { EstimateCard } from '../../components/monitor/EstimateCard'
import { NotificationLog } from '../../components/monitor/NotificationLog'
import { ReminderTimeline } from '../../components/monitor/ReminderTimeline'
import { SeverityBadge } from '../../components/monitor/SeverityBadge'
import { AppBar, Screen } from '../../components/shell'
import { useCamera, useFrameSampler } from '../../lib/camera'
import {
  ASSET_LABEL,
  DAMAGE_LABEL,
  frameCostStory,
  monitoringApi,
  type MonitorAlert,
  type MonitorDetail,
} from '../../lib/monitoring'
import { useSimClock } from '../../lib/simClock'
import { useAuth } from '../../lib/store'
import { cn, haptic } from '../../lib/ui'

/** Real milliseconds between refreshes. Swap this screen to realtime by
 *  deleting the interval in the effect below. */
const POLL_MS = 3000

function errorText(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback
}

export function MonitorDashboard() {
  // Same screen for a resident (/app) and the area official (/official).
  const home = useAuth().role === 'official' ? '/official' : '/app'
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const clock = useSimClock()

  const [detail, setDetail] = useState<MonitorDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)

  // The id we actually poll: the route's, or the newest monitor we can find.
  const [resolvedId, setResolvedId] = useState<string | null>(id ?? null)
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
    // No id in the URL: fall back to the owner's most recent monitor so the
    // screen still works when it is opened straight from a tab bar.
    void (async () => {
      try {
        const mine = await monitoringApi.monitors()
        if (!alive.current) return
        const newest = [...mine].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))[0]
        if (newest) setResolvedId(newest.id)
        else {
          setLoading(false)
          setError('There is nothing being watched yet. Start a live watch first.')
        }
      } catch (err) {
        if (!alive.current) return
        setLoading(false)
        setError(errorText(err, 'Could not read your watched spots.'))
      }
    })()
  }, [id])

  /* ------------------------------------------------------- the polling */

  const load = useCallback(async (monitorId: string) => {
    try {
      const next = await monitoringApi.monitor(monitorId)
      if (!alive.current) return
      setDetail(next)
      setError(null)
    } catch (err) {
      if (!alive.current) return
      setError(errorText(err, 'Could not read this watched spot.'))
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

  /* ----------------------------------------------------------- the feed */

  const monitor = detail?.monitor ?? null
  const liveFeed = monitor?.mode === 'live' && monitor.status !== 'closed'
  const cam = useCamera({ enabled: !!liveFeed, facing: 'environment' })

  const onFrame = useCallback(
    async ({ blob }: { blob: Blob; hash: string }) => {
      if (!resolvedId) return
      try {
        const res = await monitoringApi.frame(resolvedId, blob)
        if (!alive.current) return
        setDetail((d) => (d ? { ...d, monitor: res.monitor } : d))
      } catch (err) {
        // Silent on purpose: the poll above keeps the numbers honest, and a
        // toast every 10 seconds would bury the demo.
        if (import.meta.env.DEV) console.warn('frame failed', err)
      }
    },
    [resolvedId],
  )

  const sampler = useFrameSampler(cam.videoRef, {
    enabled: !!liveFeed && !!resolvedId,
    intervalMs: 10_000,
    maxPx: 512,
    quality: 0.6,
    sameFrameDistance: 4,
    onFrame,
  })

  /* --------------------------------------------------------- derivations */

  const alerts: MonitorAlert[] = useMemo(() => detail?.alerts ?? [], [detail])

  // The countdown on this screen points at the next reminder still waiting,
  // because that is the thing the official is about to be nudged by.
  const nextPending = useMemo(() => {
    const pending = alerts
      .filter((a) => !a.sent_at && !a.cancelled_at)
      .sort((a, b) => +new Date(a.due_at) - +new Date(b.due_at))
    return pending[0] ?? null
  }, [alerts])

  const sentCount = useMemo(() => alerts.filter((a) => a.sent_at && !a.cancelled_at).length, [alerts])

  // The newest observation that actually carries a grade or an image.
  const latest = useMemo(() => {
    const obs = detail?.observations ?? []
    return [...obs].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
  }, [detail])

  const lastGraded = useMemo(() => latest.find((o) => o.grader) ?? null, [latest])
  const lastImage = useMemo(() => latest.find((o) => o.image_url)?.image_url ?? null, [latest])

  const checkNow = useCallback(async () => {
    setChecking(true)
    try {
      const res = await monitoringApi.tick()
      await clock.refresh()
      if (resolvedId) await load(resolvedId)
      toast.success(
        res.sent.length ? `${res.sent.length} alert(s) sent` : 'Nothing is due on the clock yet',
      )
    } catch (err) {
      toast.error(errorText(err, 'The check could not run.'))
    } finally {
      if (alive.current) setChecking(false)
    }
  }, [clock, load, resolvedId])

  /* ------------------------------------------------------------- render */

  const grader = lastGraded?.grader ?? null

  return (
    <Screen>
      <AppBar
        title="Monitoring"
        subtitle={monitor ? monitor.label || ASSET_LABEL[monitor.asset_type] : 'Loading…'}
        back
        onBack={() => navigate(`${home}/watch`)}
        right={
          <Chip
            onClick={() => {
              haptic(8)
              void checkNow()
            }}
            className="mr-1"
          >
            <span className="inline-flex items-center gap-1.5">
              <ArrowClockwise
                size={16}
                weight="bold"
                className={cn(checking && 'animate-spin')}
                aria-hidden
              />
              Check now
            </span>
          </Chip>
        }
      />

      <div className="space-y-4 px-screen pb-10">
        {error && (
          <p className="rounded-input border border-danger/40 bg-danger-tint p-3.5 text-small text-danger">
            {error}
          </p>
        )}

        {/* ------------------------------------------------- the numbers */}
        <div className="grid grid-cols-3 gap-2">
          {loading && !monitor ? (
            <>
              <Skeleton className="h-[74px]" />
              <Skeleton className="h-[74px]" />
              <Skeleton className="h-[74px]" />
            </>
          ) : (
            <>
              <StatCard label="Frames screened" value={monitor?.frames_screened ?? 0} />
              <StatCard label="AI grades run" value={monitor?.grades_run ?? 0} />
              <StatCard label="Alerts sent" value={sentCount} />
            </>
          )}
        </div>

        {/* ------------------------------------------------- 1. the feed */}
        {liveFeed ? (
          <>
            <CameraPane
              enabled
              facing={cam.facing}
              onFlip={cam.flip}
              videoRef={cam.videoRef}
              error={cam.error}
              starting={cam.starting}
              hasMultipleCameras={cam.hasMultipleCameras}
              onRetry={cam.retry}
              overlay={<span className="num">{sampler.sampled} frames</span>}
              footer={<SeverityBadge severity={monitor?.severity ?? null} size="sm" />}
            />
            <p className="num text-tiny text-ink2">{frameCostStory(sampler)}</p>
          </>
        ) : lastImage ? (
          <figure>
            <img
              src={lastImage}
              alt="The most recent frame the AI looked at"
              className="aspect-[4/3] w-full rounded-card border border-line object-cover"
            />
            <figcaption className="mt-1.5 text-tiny text-ink2">
              The last frame the AI looked at. The camera is off in demo mode.
            </figcaption>
          </figure>
        ) : (
          <div className="card grid aspect-[4/3] place-items-center p-6 text-center">
            <p className="text-small text-ink2">
              No frames yet. Open the live watch and point the camera at something.
            </p>
          </div>
        )}

        {/* --------------------------------------- 2. what the AI measured */}
        <section className="card p-4">
          <p className="text-tiny font-semibold uppercase tracking-wide text-ink2">
            Latest analysis
          </p>
          {grader ? (
            <>
              <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2.5">
                <Fact label="What it is" value={ASSET_LABEL[grader.asset_type]} />
                <Fact label="What is wrong" value={DAMAGE_LABEL[grader.damage_type]} />
                <Fact
                  label="How long"
                  value={grader.est_length_cm === null ? 'not measurable' : `${grader.est_length_cm} cm`}
                />
                <Fact
                  label="How wide"
                  value={grader.est_width_mm === null ? 'not measurable' : `${grader.est_width_mm} mm`}
                />
                <Fact label="Is it growing" value={grader.spreading_signs ? 'Yes' : 'No sign of it'} />
                <Fact label="Water on it" value={grader.water_present ? 'Yes' : 'No'} />
              </dl>

              {/* The honesty caveat the contract insists on (section 4.2). */}
              {!grader.size_reference_available && (
                <p className="mt-3 flex items-start gap-2 rounded-input bg-fill p-3 text-tiny text-ink2">
                  <Ruler size={16} className="mt-0.5 shrink-0" aria-hidden />
                  <span>
                    There was no object of known size in the frame, so these sizes are a rough guess.
                  </span>
                </p>
              )}

              {grader.reasons.length > 0 && (
                <ul className="mt-3 space-y-1.5 border-t border-line pt-3">
                  {grader.reasons.map((r, i) => (
                    <li key={`${i}-${r.slice(0, 12)}`} className="text-small text-ink2">
                      {r}
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p className="mt-1.5 text-small text-ink2">
              Nothing has been graded yet. The expensive model only runs once the cheap one finds
              damage.
            </p>
          )}
        </section>

        {/* ------------------------------------------- 3. how bad it is */}
        <div className="flex flex-wrap items-center gap-2">
          <SeverityBadge severity={monitor?.severity ?? null} />
          {monitor && (
            <span className="text-tiny text-ink2">
              {ASSET_LABEL[monitor.asset_type]} · watching since{' '}
              <span className="num">
                {new Date(monitor.created_at).toLocaleDateString(undefined, {
                  day: 'numeric',
                  month: 'short',
                })}
              </span>
            </span>
          )}
        </div>

        {/* -------------------------------- 4 + 5. the window and countdown */}
        <EstimateCard
          estimate={monitor?.estimate ?? null}
          severity={monitor?.severity ?? null}
          simNow={clock.simNow}
          dueAt={nextPending?.due_at ?? null}
          loading={loading && !monitor}
        />

        {/* ------------------------------------------- 6. what will go out */}
        <div>
          <SectionTitle>Reminder schedule</SectionTitle>
          <ReminderTimeline alerts={alerts} simNow={clock.simNow} />
        </div>

        {/* ----------------------------------------- 7. what already went */}
        <div>
          <SectionTitle>Notifications sent</SectionTitle>
          <NotificationLog
            alerts={alerts}
            simNow={clock.simNow}
            emptyHint="Speed the demo clock up and the first alert lands here within a few seconds."
          />
        </div>
      </div>
    </Screen>
  )
}

/** One label-and-value pair in the analysis grid. */
function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-tiny text-ink2">{label}</dt>
      <dd className="num truncate text-label text-ink">{value}</dd>
    </div>
  )
}
