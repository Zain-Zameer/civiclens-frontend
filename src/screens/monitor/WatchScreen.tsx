/**
 * "Live watch" — the CCTV screen. Route: /app/watch
 *
 * Point the phone at something public. The browser samples one frame every few
 * seconds (never a stream — contract section 9), skips frames that look the
 * same as the last one it sent, and posts the rest to the cheap screener. When
 * the screener finds damage the server runs the expensive grader, our rules
 * engine turns that into a repair window, and the estimate appears below.
 *
 * Two deliberate choices worth reading:
 *
 * * Demo mode turns the camera OFF and the bundled sample photos drive the same
 *   pipeline. A classroom has bad light and no potholes.
 * * The frame counters are printed as a cost story ("42 looked at, 6 sent to
 *   the AI"), because the point of the sampling is that it is cheap.
 */

import { ArrowSquareOut, Camera, SealCheck, Warning } from '@phosphor-icons/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { Button, Chip, SectionTitle } from '../../components/bits'
import { CameraPane } from '../../components/monitor/CameraPane'
import { DemoControls } from '../../components/monitor/DemoControls'
import { EstimateCard } from '../../components/monitor/EstimateCard'
import { SeverityBadge } from '../../components/monitor/SeverityBadge'
import { AppBar, Screen } from '../../components/shell'
import { useCamera, useFrameSampler } from '../../lib/camera'
import {
  ASSET_LABEL,
  DAMAGE_LABEL,
  frameCostStory,
  monitoringApi,
  type AssetType,
  type DamageSeverity,
  type Estimate,
  type Monitor,
  type MonitorConfig,
  type MonitorMode,
  type Screener,
  type Verification,
} from '../../lib/monitoring'
import { currentPosition } from '../../lib/photo'
import { useSimClock } from '../../lib/simClock'
import { useAuth } from '../../lib/store'
import { cn, haptic } from '../../lib/ui'

/* How often the browser even *considers* a frame. Real seconds, never sim
   seconds: a phone camera cannot be sped up (contract section 6). */
const FRAME_INTERVAL = { live: 10_000, demo: 4_000 } as const

/* Shown until GET /config answers, so the clock chips are never empty. */
const FALLBACK_SPEEDS = [
  { value: 1, label: 'Real time' },
  { value: 3600, label: '1 hour/sec' },
  { value: 43200, label: '1 month/min' },
  { value: 86400, label: '2 months/min' },
]

const ASSET_ORDER: AssetType[] = ['road', 'bridge', 'wall', 'pipe', 'pole', 'building', 'other']

function errorText(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback
}

export function WatchScreen() {
  // Residents live under /app, the area official under /official. Both get this
  // screen, so every link is built from the signed-in role.
  const home = useAuth().role === 'official' ? '/official' : '/app'
  const navigate = useNavigate()
  const [config, setConfig] = useState<MonitorConfig | null>(null)
  const [monitor, setMonitor] = useState<Monitor | null>(null)
  const [mode, setMode] = useState<MonitorMode>('live')
  const [assetType, setAssetType] = useState<AssetType>('road')

  const [screener, setScreener] = useState<Screener | null>(null)
  const [estimate, setEstimate] = useState<Estimate | null>(null)
  const [severity, setSeverity] = useState<DamageSeverity | null>(null)

  const [busySample, setBusySample] = useState<string | null>(null)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [proofBusy, setProofBusy] = useState(false)
  const [proof, setProof] = useState<{ verification: Verification | null; passed: boolean } | null>(
    null,
  )

  const clock = useSimClock()
  const photoInput = useRef<HTMLInputElement | null>(null)
  const proofInput = useRef<HTMLInputElement | null>(null)
  // Stops a late response from writing into a screen the user has left.
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  /* ------------------------------------------------------------- config */

  useEffect(() => {
    void (async () => {
      try {
        const c = await monitoringApi.config()
        if (alive.current) setConfig(c)
      } catch (err) {
        toast.error(errorText(err, 'Could not read the monitoring settings.'))
      }
    })()
  }, [])

  /* ------------------------------------------- the monitor we write into */

  /**
   * Reuse the owner's newest monitor, or make one. The asset type matters to
   * the rules engine, so a monitor is tied to the type it was made for: pick a
   * different type and we start a fresh monitor rather than mislabel this one.
   */
  const ensureMonitor = useCallback(
    async (wantType: AssetType, wantMode: MonitorMode): Promise<Monitor | null> => {
      try {
        const mine = await monitoringApi.monitors()
        const match = mine.find((m) => m.asset_type === wantType && m.status !== 'closed')
        if (match) return match

        // The classroom has poor GPS, so location is a bonus, never a blocker.
        let lat: number | null = null
        let lng: number | null = null
        try {
          const pos = await currentPosition(6000)
          lat = pos.lat
          lng = pos.lng
        } catch {
          /* no fix, or permission refused — carry on without coordinates */
        }

        return await monitoringApi.createMonitor({
          label: `Live watch — ${ASSET_LABEL[wantType]}`,
          asset_type: wantType,
          lat,
          lng,
          mode: wantMode,
        })
      } catch (err) {
        toast.error(errorText(err, 'Could not start a watch on the server.'))
        return null
      }
    },
    [],
  )

  useEffect(() => {
    void (async () => {
      const m = await ensureMonitor(assetType, mode)
      if (!alive.current || !m) return
      setMonitor(m)
      setSeverity(m.severity)
      setEstimate(m.estimate)
    })()
  }, [assetType, mode, ensureMonitor])

  /* -------------------------------------------------------- the camera */

  // Demo mode runs on bundled photos, so the camera is stopped entirely —
  // no permission prompt, no battery, nothing to go wrong on stage.
  const cameraOn = mode === 'live' && !!monitor
  const cam = useCamera({ enabled: cameraOn, facing: 'environment' })

  const monitorId = monitor?.id ?? null
  const intervalMs = mode === 'demo' ? FRAME_INTERVAL.demo : FRAME_INTERVAL.live

  const onFrame = useCallback(
    async ({ blob }: { blob: Blob; hash: string }) => {
      if (!monitorId) return
      try {
        const res = await monitoringApi.frame(monitorId, blob)
        if (!alive.current) return
        setMonitor(res.monitor)
        if (res.screener) setScreener(res.screener)
        if (res.estimate) setEstimate(res.estimate)
        setSeverity(res.monitor.severity)
        if (res.alerts.length) haptic(12)
      } catch (err) {
        // A failed frame is not worth a toast every 10 seconds; the screen
        // simply stops updating and the next frame tries again.
        if (import.meta.env.DEV) console.warn('frame failed', err)
      }
    },
    [monitorId],
  )

  const sampler = useFrameSampler(cam.videoRef, {
    enabled: cameraOn && !!monitorId,
    intervalMs,
    maxPx: 512,
    quality: 0.6,
    sameFrameDistance: 4,
    onFrame,
  })

  /* --------------------------------------------------------- the actions */

  const applyGrade = useCallback(
    (res: { monitor: Monitor; estimate: Estimate | null; alerts: unknown[] }) => {
      setMonitor(res.monitor)
      setSeverity(res.monitor.severity)
      if (res.estimate) setEstimate(res.estimate)
      if (res.alerts.length) haptic(14)
    },
    [],
  )

  const pickSample = useCallback(
    async (sampleId: string) => {
      if (!monitorId) return
      setBusySample(sampleId)
      try {
        const res = await monitoringApi.sample(monitorId, sampleId)
        if (!alive.current) return
        applyGrade(res)
        toast.success('Sample analysed')
      } catch (err) {
        toast.error(errorText(err, 'That sample could not be analysed.'))
      } finally {
        if (alive.current) setBusySample(null)
      }
    },
    [monitorId, applyGrade],
  )

  const sendPhoto = useCallback(
    async (file: File | undefined) => {
      if (!file || !monitorId) return
      setPhotoBusy(true)
      try {
        const res = await monitoringApi.photo(monitorId, file)
        if (!alive.current) return
        applyGrade(res)
        toast.success('Photo graded')
      } catch (err) {
        toast.error(errorText(err, 'That photo could not be graded.'))
      } finally {
        if (alive.current) setPhotoBusy(false)
      }
    },
    [monitorId, applyGrade],
  )

  const sendProof = useCallback(
    async (file: File | undefined) => {
      if (!file || !monitorId) return
      setProofBusy(true)
      try {
        const res = await monitoringApi.proof(monitorId, file)
        if (!alive.current) return
        setMonitor(res.monitor)
        setProof({ verification: res.verification, passed: res.passed })
        if (res.passed) toast.success('Repair verified — reminders stop here.')
        else toast.error('The check did not pass. The issue stays open.')
      } catch (err) {
        toast.error(errorText(err, 'That repair photo could not be checked.'))
      } finally {
        if (alive.current) setProofBusy(false)
      }
    },
    [monitorId],
  )

  /* Demo mode has no camera, so the bundled "after" photo stands in for the
     official's proof. Same check, same consequences. */
  const sendSampleProof = useCallback(
    async (sampleId: string) => {
      if (!monitorId) return
      setProofBusy(true)
      try {
        const res = await monitoringApi.sampleProof(monitorId, sampleId)
        if (!alive.current) return
        setMonitor(res.monitor)
        setProof({ verification: res.verification, passed: res.passed })
        if (res.passed) toast.success('Repair verified — reminders stop here.')
        else toast.error('The check did not pass. The issue stays open.')
      } catch (err) {
        toast.error(errorText(err, 'That repair photo could not be checked.'))
      } finally {
        if (alive.current) setProofBusy(false)
      }
    },
    [monitorId],
  )

  const tick = useCallback(async () => {
    try {
      const res = await monitoringApi.tick()
      await clock.refresh()
      toast.success(
        res.sent.length ? `${res.sent.length} alert(s) sent` : 'Nothing is due on the clock yet',
      )
    } catch (err) {
      toast.error(errorText(err, 'The check could not run.'))
    }
  }, [clock])

  /* ----------------------------------------------------------- display */

  const speeds = useMemo(
    () => (config?.speeds?.length ? config.speeds : FALLBACK_SPEEDS),
    [config],
  )

  // The demo only reads well at demo speed, so switching into demo mode nudges
  // a real-time clock up to a month a minute. The user can still pick 1x after.
  useEffect(() => {
    if (mode !== 'demo' || !clock.clock || clock.clock.speed !== 1) return
    void clock.setSpeed(config?.demo_default_speed ?? 43200)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, clock.clock?.speed, config?.demo_default_speed])

  // The end of the repair window, on the sim clock: when the damage was
  // detected plus the widest the estimate allows. The dashboard counts down to
  // the next *reminder*; here we count down to the deadline itself.
  const deadline = useMemo(() => {
    if (!monitor?.detected_sim_at || !estimate) return null
    const from = new Date(monitor.detected_sim_at).getTime()
    if (!Number.isFinite(from)) return null
    return new Date(from + estimate.window_max_days * 86_400_000).toISOString()
  }, [monitor?.detected_sim_at, estimate])

  return (
    <Screen>
      <AppBar
        title="Live watch"
        subtitle={ASSET_LABEL[assetType]}
        back
        onBack={() => navigate(home)}
      />

      {/* Hidden inputs: the phone's own camera UI is better than anything we
          could build, so the buttons just open it. */}
      <input
        ref={photoInput}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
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
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          void sendProof(f)
        }}
      />

      <div className="space-y-4 px-screen pb-10">
        {/* --------------------------------------------- demo controls */}
        <DemoControls
          mode={mode}
          onModeChange={setMode}
          // the "after" photos are repair proof, not something to grade as damage
          samples={(config?.samples ?? []).filter((s) => s.role !== 'after')}
          onPickSample={(id) => void pickSample(id)}
          busySample={busySample}
          clock={clock}
          speeds={speeds}
          onTick={() => void tick()}
        />

        {/* ------------------------------------------ what we are watching */}
        <div>
          <p className="mb-2 text-tiny font-semibold uppercase tracking-wide text-ink2">
            What is in front of the camera
          </p>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 no-scrollbar">
            {(config?.asset_types?.length ? config.asset_types : ASSET_ORDER).map((a) => (
              <Chip
                key={a}
                active={assetType === a}
                onClick={() => {
                  haptic(6)
                  setAssetType(a)
                }}
              >
                {ASSET_LABEL[a]}
              </Chip>
            ))}
          </div>
        </div>

        {/* ------------------------------------------------- the feed.
            In demo mode there is no feed to count frames over, so the little
            frame chip is left off rather than reading "0 frames". */}
        <CameraPane
          enabled={cameraOn}
          facing={cam.facing}
          onFlip={cam.flip}
          videoRef={cam.videoRef}
          error={cam.error}
          starting={cam.starting}
          hasMultipleCameras={cam.hasMultipleCameras}
          onRetry={cam.retry}
          overlay={mode === 'demo' ? undefined : <span className="num">{sampler.sampled} frames</span>}
          footer={<SeverityBadge severity={severity} size="sm" />}
        />

        {/* --------------------------------- what the cheap model just saw */}
        <section className="card p-4">
          <p className="text-tiny font-semibold uppercase tracking-wide text-ink2">
            Latest quick check
          </p>
          {screener ? (
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-small text-ink2">
              <span className={cn('font-semibold', screener.damage_present ? 'text-ink' : 'text-ink2')}>
                {screener.damage_present ? 'Damage seen' : 'No damage seen'}
              </span>
              <span>{ASSET_LABEL[screener.asset_type]}</span>
              <span>{DAMAGE_LABEL[screener.damage_type]}</span>
              <span className="num">
                {screener.heavy_vehicle_count} heavy vehicle
                {screener.heavy_vehicle_count === 1 ? '' : 's'} in frame
              </span>
            </div>
          ) : (
            <p className="mt-1.5 text-small text-ink2">
              {mode === 'demo'
                ? 'Tap a sample photo above to run the pipeline.'
                : 'Hold the camera steady — the first frame goes out in a few seconds.'}
            </p>
          )}

          <p className="num mt-3 border-t border-line pt-3 text-tiny text-ink2">
            {frameCostStory(sampler)}
          </p>
        </section>

        {/* ----------------------------------------------- the estimate */}
        <EstimateCard
          estimate={estimate}
          severity={severity}
          simNow={clock.simNow}
          dueAt={deadline}
          loading={!monitor && !estimate}
        />

        {/* -------------------------------------------------- the actions */}
        <div className="space-y-2.5">
          <Button
            onClick={() => {
              haptic(10)
              photoInput.current?.click()
            }}
            loading={photoBusy}
            disabled={!monitorId}
          >
            <Camera size={20} weight="fill" aria-hidden />
            Take a full photo
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              haptic(10)
              proofInput.current?.click()
            }}
            loading={proofBusy}
            disabled={!monitorId}
          >
            Upload repair proof
          </Button>
          {/* In demo mode the bundled "after" photo plays the official's proof. */}
          {mode === 'demo' &&
            (config?.samples ?? [])
              .filter((s) => s.role === 'after')
              .map((s) => (
                <Button
                  key={s.id}
                  variant="secondary"
                  onClick={() => {
                    haptic(10)
                    void sendSampleProof(s.id)
                  }}
                  loading={proofBusy}
                  disabled={!monitorId}
                >
                  Proof: {s.name}
                </Button>
              ))}
          <p className="text-tiny text-ink2">
            A full photo always reaches the grader. A repair photo is checked against the first one.
          </p>
        </div>

        {/* ------------------------------------- the before/after verdict */}
        {proof && (
          <section className="card p-4">
            <div className="flex items-start gap-2.5">
              {proof.passed ? (
                <SealCheck size={22} weight="fill" className="mt-0.5 shrink-0 text-primary" aria-hidden />
              ) : (
                <Warning size={22} weight="fill" className="mt-0.5 shrink-0 text-danger" aria-hidden />
              )}
              <div className="min-w-0">
                <p className={cn('text-label', proof.passed ? 'text-primary' : 'text-danger')}>
                  {proof.passed ? 'Repair check passed' : 'Repair check failed'}
                </p>
                <p className="mt-0.5 text-small text-ink2">
                  {proof.verification?.notes ?? 'The model could not read the photo.'}
                </p>
                <p className="mt-1.5 text-tiny text-ink2">
                  {proof.passed
                    ? 'Reminders stop here.'
                    : 'A failed check keeps the issue open, so the reminders carry on.'}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* ------------------------------------------- off to the dashboard */}
        <SectionTitle>Watching it over time</SectionTitle>
        <Link
          to={monitorId ? `${home}/watch/${monitorId}` : `${home}/watch`}
          className="card flex items-center justify-between gap-3 p-4 press focus-ring"
        >
          <span className="min-w-0">
            <span className="block text-label text-ink">Open the monitoring dashboard</span>
            <span className="block text-tiny text-ink2">
              The reminder schedule, the countdown and every alert sent so far.
            </span>
          </span>
          <ArrowSquareOut size={20} className="shrink-0 text-primary" aria-hidden />
        </Link>
      </div>
    </Screen>
  )
}
