import {
  ArrowsClockwise,
  Camera,
  Check,
  CircleNotch,
  Crosshair,
  Images,
  MapPin,
  PaperPlaneTilt,
  Users,
  WarningCircle,
} from '@phosphor-icons/react'
import confetti from 'canvas-confetti'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { Button, SeverityMeter, TextLink } from '../../components/bits'
import { PinPicker } from '../../components/MapView'
import { AppBar, Screen } from '../../components/shell'
import { ApiError, api } from '../../lib/api'
import { currentPosition, preparePhoto, reverseGeocode, type PhotoResult } from '../../lib/photo'
import { lastKnown, remember as rememberPos } from '../../lib/useLocation'
import { CATEGORY, cn, ease, haptic, prefersReducedMotion, sev } from '../../lib/ui'
import type { Analysis } from '../../lib/types'

type Step = 'capture' | 'locate' | 'scanning' | 'result'

const CHECKS = [
  'Identifying the problem',
  'Judging how serious it is',
  'Checking schools and hospitals nearby',
  'Looking for duplicate reports',
] as const

/** One plain sentence explaining the score, built from what the AI returned. */
function whySentence(a: Analysis): string {
  const size =
    a.visual_severity >= 5
      ? 'Severe'
      : a.visual_severity === 4
        ? 'Large'
        : a.visual_severity === 3
          ? 'Moderate'
          : a.visual_severity === 2
            ? 'Small'
            : 'Very small'
  const what = CATEGORY[a.category].label.toLowerCase()
  const coverage =
    a.coverage >= 0.7
      ? 'covering most of the view'
      : a.coverage >= 0.45
        ? 'covering about half of the view'
        : 'covering part of the view'

  const parts = [`${size} ${what}, ${coverage}`]
  const near = a.near_sensitive_place?.items?.[0]
  if (near) parts.push(`${near.distance_m} m from ${near.name}`)
  if (a.report_count > 1) parts.push(`${a.report_count} people have reported it`)
  return parts.join(', ') + '.'
}

export function ReportFlow() {
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>('capture')
  const [photo, setPhoto] = useState<PhotoResult | null>(null)
  const [point, setPoint] = useState(lastKnown)
  const [gpsNote, setGpsNote] = useState('Finding your location')
  const [address, setAddress] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const [ticked, setTicked] = useState(0)
  const [results, setResults] = useState<string[]>([])
  const [failure, setFailure] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [recenter, setRecenter] = useState<[number, number] | null>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)

  /* -------------------------------------------------------- pick a photo */

  const loadAddress = async (p: { lat: number; lng: number }) => {
    setAddress(null)
    setAddress(await reverseGeocode(p.lat, p.lng))
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    haptic(10)
    try {
      const prepared = await preparePhoto(file)
      setPhoto(prepared)
      setStep('locate')

      if (prepared.gps) {
        setPoint(prepared.gps)
        rememberPos(prepared.gps)
        setGpsNote('Taken from the photo')
        setRecenter([prepared.gps.lat, prepared.gps.lng])
        void loadAddress(prepared.gps)
      } else {
        try {
          const pos = await currentPosition()
          setPoint(pos)
          rememberPos(pos)
          setGpsNote('From your phone')
          setRecenter([pos.lat, pos.lng])
          void loadAddress(pos)
        } catch (e) {
          setGpsNote((e as Error).message)
          void loadAddress(point)
        }
      }
    } catch {
      toast.error('That image could not be opened. Please try another photo.')
    }
  }

  useEffect(() => {
    if (step !== 'locate' || !photo) return
    const t = setTimeout(() => void loadAddress(point), 400)
    return () => clearTimeout(t)
  }, [point.lat, point.lng]) // eslint-disable-line react-hooks/exhaustive-deps

  /* --------------------------------------------------------------- scan */

  const runScan = async () => {
    if (!photo) return
    haptic(10)
    setFailure(null)
    setAnalysis(null)
    setTicked(0)
    setResults([])
    setStep('scanning')

    const started = Date.now()
    const timers = [0, 1, 2].map((i) => setTimeout(() => setTicked((t) => Math.max(t, i)), 500 + i * 700))

    try {
      const result = await api.analyze(photo.blob, point.lat, point.lng)
      timers.forEach(clearTimeout)

      const sensitive = result.near_sensitive_place
      setResults([
        CATEGORY[result.category].label,
        `${sev(result.final_severity).level} · ${sev(result.final_severity).label}`,
        sensitive.found
          ? `${sensitive.items[0].name}, ${sensitive.items[0].distance_m} m away`
          : sensitive.checked
            ? 'Nothing sensitive within 200 m'
            : 'We will finish this check shortly',
        result.duplicate
          ? `Matches a report ${result.duplicate.distance_m} m away`
          : 'This is a new report',
      ])

      // tick the checklist one by one, then show the result
      const reduced = prefersReducedMotion()
      const stepDelay = reduced ? 0 : 230
      for (let i = 0; i < CHECKS.length; i++) {
        setTimeout(() => setTicked(i + 1), stepDelay * i)
      }
      const elapsed = Date.now() - started
      const hold = reduced ? 100 : Math.max(900, 1900 - elapsed)
      setAnalysis(result)
      setTimeout(() => {
        haptic(12)
        setStep('result')
      }, hold)
    } catch (e) {
      timers.forEach(clearTimeout)
      haptic([30, 50, 30])
      setFailure((e as ApiError).message)
    }
  }

  /* ------------------------------------------------------------- submit */

  const submit = async () => {
    if (!analysis || submitting) return
    setSubmitting(true)
    try {
      const res = await api.submit(analysis.analysis_id, note.trim() || null, address)
      haptic([12, 30, 12])
      if (!prefersReducedMotion()) {
        void confetti({
          particleCount: 70,
          spread: 62,
          startVelocity: 34,
          origin: { y: 0.75 },
          colors: ['#1F6F4A', '#F2C230', '#FFFFFF'],
          disableForReducedMotion: true,
        })
      }
      toast.success(res.merged ? 'Added to a report already open' : 'Report sent. Thank you.')
      navigate(`/app/complaint/${res.complaint.id}`, { replace: true })
    } catch (e) {
      setSubmitting(false)
      toast.error((e as ApiError).message)
    }
  }

  const reset = () => {
    setPhoto(null)
    setAnalysis(null)
    setFailure(null)
    setNote('')
    setStep('capture')
  }

  /* -------------------------------------------------------------- views */

  const titles: Record<Step, string> = {
    capture: 'Report a problem',
    locate: 'Check the place',
    scanning: 'Looking at your photo',
    result: 'What we found',
  }

  return (
    <Screen scroll={step !== 'capture'}>
      <AppBar
        title={titles[step]}
        back
        onBack={() => (step === 'capture' ? navigate('/app') : reset())}
      />

      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          void onFile(file)
        }}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          void onFile(file)
        }}
      />

      <AnimatePresence mode="wait">
        {/* ------------------------------------------------------ capture */}
        {step === 'capture' && (
          <motion.div
            key="capture"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease }}
            className="flex flex-1 flex-col px-screen pb-8"
          >
            <p className="text-body text-ink2">
              Stand a few steps back so the whole problem is in the picture.
            </p>

            <div className="my-auto py-8">
              <button
                onClick={() => {
                  haptic(12)
                  cameraRef.current?.click()
                }}
                className="flex w-full flex-col items-center gap-4 rounded-card border-[1.5px] border-dashed border-line2 bg-surface px-6 py-12 press focus-ring hover:border-primary"
              >
                <span className="grid h-20 w-20 place-items-center rounded-full bg-primary text-white">
                  <Camera size={38} weight="fill" aria-hidden />
                </span>
                <span className="text-section text-ink">Open the camera</span>
                <span className="text-small text-ink2">Point at the problem and take one photo</span>
              </button>

              <Button variant="secondary" className="mt-3" onClick={() => galleryRef.current?.click()}>
                <Images size={22} aria-hidden /> Choose a photo instead
              </Button>
            </div>

            <div className="rounded-card border border-line bg-surface p-4">
              <p className="text-label text-ink">What you can report</p>
              <p className="mt-1 text-small text-ink2">
                Potholes and broken roads · rubbish piles · broken street lights · water on the road ·
                sewage overflows
              </p>
            </div>
          </motion.div>
        )}

        {/* ------------------------------------------------------- locate */}
        {step === 'locate' && photo && (
          <motion.div
            key="locate"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease }}
            className="flex flex-1 flex-col px-screen pb-8"
          >
            <div className="relative overflow-hidden rounded-card border border-line">
              <img src={photo.previewUrl} alt="The photo you took" className="max-h-[32dvh] w-full object-cover" />
              <button
                onClick={() => cameraRef.current?.click()}
                className="absolute bottom-3 right-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-surface px-3.5 text-small font-semibold text-ink shadow-card press focus-ring"
              >
                <ArrowsClockwise size={16} weight="bold" aria-hidden /> Take again
              </button>
            </div>

            <div className="mt-4 overflow-hidden rounded-card border border-line">
              <div className="h-[160px]">
                <PinPicker value={point} onChange={setPoint} recenterTo={recenter} />
              </div>
              <div className="flex items-start gap-3 bg-surface px-4 py-3.5">
                <MapPin size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-body font-semibold text-ink">
                    {address ?? 'Looking up the address…'}
                  </p>
                  <p className="text-small text-ink2">{gpsNote}</p>
                </div>
                <button
                  aria-label="Use my current location"
                  onClick={async () => {
                    try {
                      const pos = await currentPosition()
                      setPoint(pos)
                      rememberPos(pos)
                      setRecenter([pos.lat, pos.lng])
                      setGpsNote('From your phone')
                      haptic(10)
                    } catch (e) {
                      toast.error((e as Error).message)
                    }
                  }}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary-tint text-primary press focus-ring"
                >
                  <Crosshair size={20} aria-hidden />
                </button>
              </div>
            </div>
            <p className="mt-2 text-small text-ink2">
              Drag the pin or tap the map if it is not in the right spot.
            </p>

            <label className="mt-6 block">
              <span className="mb-1.5 block text-label text-ink">Anything to add? (optional)</span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                maxLength={500}
                placeholder="Right outside the school gate. A scooter already fell here."
                className="w-full resize-none rounded-input border-[1.5px] border-line2 bg-surface p-4 text-body text-ink placeholder:text-muted focus:border-primary focus:shadow-[0_0_0_3px_rgb(var(--primary-tint))] focus:outline-none"
              />
            </label>

            <div className="mt-auto pt-6">
              <Button onClick={runScan}>Check this photo</Button>
            </div>
          </motion.div>
        )}

        {/* ----------------------------------------------------- scanning */}
        {step === 'scanning' && photo && (
          <motion.div
            key="scanning"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-1 flex-col px-screen pb-8"
          >
            <div className="overflow-hidden rounded-card border border-line bg-surface">
              <div className="relative">
                <img src={photo.previewUrl} alt="" className="max-h-[34dvh] w-full object-cover" />
                {!failure && (
                  <motion.span
                    initial={{ top: '-4%' }}
                    animate={{ top: ['-4%', '102%'] }}
                    transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                    className="absolute inset-x-0 h-[3px] bg-yellow"
                    aria-hidden
                  />
                )}
              </div>
            </div>

            <ul className="mt-5 space-y-3" aria-live="polite">
              {CHECKS.map((label, i) => {
                const done = i < ticked
                const active = i === ticked && !failure
                return (
                  <li key={label} className="flex items-start gap-3">
                    <span
                      className={cn(
                        'mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2',
                        done
                          ? 'border-primary bg-primary text-white'
                          : 'border-line bg-surface text-muted',
                      )}
                      aria-hidden
                    >
                      {done ? (
                        <Check size={13} weight="bold" />
                      ) : active ? (
                        <CircleNotch size={13} weight="bold" className="animate-spin" />
                      ) : null}
                    </span>
                    <span className="min-w-0">
                      <span className={cn('block text-body', done ? 'text-ink' : 'text-ink2')}>
                        {label}
                      </span>
                      {done && results[i] && (
                        <motion.span
                          initial={{ opacity: 0, y: -2 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.18, ease }}
                          className="block text-small text-ink2"
                        >
                          {results[i]}
                        </motion.span>
                      )}
                    </span>
                  </li>
                )
              })}
            </ul>

            {failure && (
              <div className="mt-6 rounded-card border border-line bg-surface p-4">
                <p className="flex items-center gap-2 text-body font-semibold text-ink">
                  <WarningCircle size={22} weight="fill" className="text-danger" aria-hidden />
                  We could not use this photo
                </p>
                <p className="mt-1.5 text-small text-ink2">{failure}</p>
                <div className="mt-4 flex gap-3">
                  <Button onClick={() => cameraRef.current?.click()}>
                    <Camera size={20} weight="fill" aria-hidden /> Take another
                  </Button>
                  <Button variant="secondary" onClick={() => setStep('locate')}>
                    Back
                  </Button>
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* ------------------------------------------------------- result */}
        {step === 'result' && analysis && photo && (
          <motion.div
            key="result"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease }}
            className="flex flex-1 flex-col px-screen pb-8"
          >
            <div className="card overflow-hidden">
              <img src={photo.previewUrl} alt="" className="h-[150px] w-full object-cover" />
              <div className="p-4">
                <p className="text-small text-ink2">The problem</p>
                <h2 className="text-section text-ink">{CATEGORY[analysis.category].label}</h2>

                <div className="mt-4">
                  <p className="text-small text-ink2">How serious</p>
                  <SeverityMeter value={analysis.final_severity} className="mt-1.5" />
                  <p className="mt-2 text-body text-ink">{whySentence(analysis)}</p>
                </div>

                <div className="mt-4 border-t border-line pt-3.5">
                  <p className="text-small text-ink2">Goes to</p>
                  <p className="text-body font-semibold text-ink">{analysis.department_name}</p>
                </div>
              </div>
            </div>

            {analysis.duplicate && (
              <div className="mt-3 flex items-start gap-3 rounded-card border border-line bg-surface p-4">
                <Users size={22} className="mt-0.5 shrink-0 text-primary" aria-hidden />
                <p className="text-body text-ink">
                  <span className="font-semibold">
                    {analysis.duplicate.report_count}{' '}
                    {analysis.duplicate.report_count === 1 ? 'neighbour has' : 'neighbours have'}{' '}
                    already reported this.
                  </span>{' '}
                  <span className="text-ink2">
                    We will add your report to theirs instead of starting a new one.
                  </span>
                </p>
              </div>
            )}

            <div className="mt-3 rounded-card border border-line bg-surface p-4">
              <p className="text-small text-ink2">Where</p>
              <p className="text-body text-ink">{address ?? 'Pinned on the map'}</p>
              {note.trim() && <p className="mt-2 text-small text-ink2">Your note: {note.trim()}</p>}
            </div>

            <div className="mt-auto pt-6">
              <Button loading={submitting} onClick={submit}>
                <PaperPlaneTilt size={20} weight="fill" aria-hidden />
                {analysis.duplicate ? 'Add my report' : 'Send this report'}
              </Button>
              <p className="mt-4 text-center text-small text-ink2">
                <TextLink onClick={() => setStep('locate')}>Change the photo or place</TextLink>
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Screen>
  )
}
