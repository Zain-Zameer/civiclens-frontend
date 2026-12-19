import {
  ArrowsClockwise,
  Bell,
  Camera,
  Check,
  CircleNotch,
  Crosshair,
  FrameCorners,
  Images,
  MapPin,
  PaperPlaneTilt,
  SealCheck,
  Sun,
  Users,
  WarningCircle,
} from '@phosphor-icons/react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import {
  ActionBar,
  Button,
  CategoryBadge,
  IconButton,
  SeverityMeter,
  TextArea,
  TextLink,
  TicketStub,
} from '../../components/bits'
import { StepIndicator } from '../../components/citizen/StepIndicator'
import { scanProblem, sendProblem, type Problem } from '../../components/citizen/messages'
import { PinPicker } from '../../components/MapView'
import { ReportSentIllustration } from '../../components/illustrations'
import { Sheet } from '../../components/Sheet'
import { AppBar, Screen } from '../../components/shell'
import { api } from '../../lib/api'
import { currentPosition, preparePhoto, reverseGeocode, type PhotoResult } from '../../lib/photo'
import type { Analysis, Category, Complaint } from '../../lib/types'
import { lastKnown, remember as rememberPos } from '../../lib/useLocation'
import { CATEGORY, cn, dur, ease, haptic, prefersReducedMotion, reference, sev } from '../../lib/ui'

/* ------------------------------------------------------------------ steps */

type Step = 'capture' | 'locate' | 'scanning' | 'result' | 'sent'

/** What the person sees in the step indicator. Scanning is "Check"; the
 *  result screen is where they "Send"; the sent screen completes all four. */
const STEPS = ['Photo', 'Place', 'Check', 'Send'] as const
const STEP_INDEX: Record<Step, number> = { capture: 0, locate: 1, scanning: 2, result: 3, sent: 4 }

const TITLES: Record<Step, string> = {
  capture: 'Report a problem',
  locate: 'Where is it?',
  scanning: 'Checking your photo',
  result: 'Ready to send',
  sent: 'Report sent',
}

const CHECKS = [
  'Identifying the problem',
  'Judging how serious it is',
  'Checking for schools and hospitals nearby',
  'Looking for the same report from others',
] as const

const CATEGORIES = Object.keys(CATEGORY) as Category[]

/** One plain sentence on why it scored as it did. Severity itself is shown
 *  by the meter, so this never invents a third severity vocabulary. */
function whySentence(a: Analysis): string {
  const coverage =
    a.coverage >= 0.7
      ? 'Covers most of the photo'
      : a.coverage >= 0.45
        ? 'Covers about half of the photo'
        : 'Covers part of the photo'
  const parts = [coverage]
  const near = a.near_sensitive_place?.items?.[0]
  if (near) parts.push(`${near.distance_m} m from ${near.name}`)
  if (a.report_count > 1) parts.push(`${a.report_count} people have reported it`)
  return parts.join(', ') + '.'
}

/** Same fade and 8px rise for every step, so the flow reads as one motion. */
const stepMotion = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: dur.base, ease } },
  exit: { opacity: 0, transition: { duration: dur.fast } },
}

/* ------------------------------------------------------------------- flow */

export function ReportFlow() {
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>('capture')
  const [photo, setPhoto] = useState<PhotoResult | null>(null)
  const [preparing, setPreparing] = useState(false)
  const [point, setPoint] = useState(lastKnown)
  const [locating, setLocating] = useState(false)
  const [gpsNote, setGpsNote] = useState('Finding your location')
  const [address, setAddress] = useState<string | null>(null)
  const [addressState, setAddressState] = useState<'loading' | 'found' | 'none'>('loading')
  const [note, setNote] = useState('')
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const [ticked, setTicked] = useState(0)
  const [failure, setFailure] = useState<Problem | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [sent, setSent] = useState<{ complaint: Complaint; merged: boolean } | null>(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [recenter, setRecenter] = useState<[number, number] | null>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)

  /* Every scan gets a number. A result (or failure) whose number is no longer
     current is from a scan the person walked away from, and is dropped. */
  const scanRun = useRef(0)
  const addressRun = useRef(0)
  const timers = useRef<number[]>([])
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms))
  }
  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t))
    timers.current = []
  }
  const abandonScan = () => {
    scanRun.current++
    clearTimers()
  }

  // leaving the screen mid-scan: drop the pending result and its timers
  useEffect(
    () => () => {
      scanRun.current++
      timers.current.forEach((t) => window.clearTimeout(t))
    },
    [],
  )

  /* -------------------------------------------------------- pick a photo */

  const loadAddress = async (p: { lat: number; lng: number }) => {
    const run = ++addressRun.current
    setAddressState('loading')
    const found = await reverseGeocode(p.lat, p.lng)
    if (run !== addressRun.current) return
    setAddress(found)
    setAddressState(found ? 'found' : 'none')
  }

  const locateMe = async (fromButton: boolean) => {
    setLocating(true)
    if (!fromButton) setGpsNote('Finding your location')
    try {
      const pos = await currentPosition()
      setPoint(pos)
      rememberPos(pos)
      setRecenter([pos.lat, pos.lng])
      setGpsNote('From your phone’s location')
      void loadAddress(pos)
      if (fromButton) haptic(10)
    } catch (e) {
      setGpsNote((e as Error).message)
      if (fromButton) toast.error((e as Error).message)
      else void loadAddress(point)
    } finally {
      setLocating(false)
    }
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    haptic(10)
    abandonScan()
    setFailure(null)
    setAnalysis(null)
    setSendError(null)
    setPreparing(true)
    const retake = !!photo
    try {
      const prepared = await preparePhoto(file)
      setPhoto((prev) => {
        if (prev) URL.revokeObjectURL(prev.previewUrl)
        return prepared
      })
      setStep('locate')

      if (prepared.gps) {
        setPoint(prepared.gps)
        rememberPos(prepared.gps)
        setGpsNote('Taken from the photo')
        setRecenter([prepared.gps.lat, prepared.gps.lng])
        void loadAddress(prepared.gps)
      } else if (!retake) {
        void locateMe(false)
      }
    } catch {
      toast.error("That image couldn't be opened. Please try another photo.")
    } finally {
      setPreparing(false)
    }
  }

  // dragging the pin: look the address up once it settles
  useEffect(() => {
    if (step !== 'locate' || !photo) return
    const t = window.setTimeout(() => void loadAddress(point), 400)
    return () => window.clearTimeout(t)
  }, [point.lat, point.lng]) // eslint-disable-line react-hooks/exhaustive-deps

  /* --------------------------------------------------------------- scan */

  const runScan = async () => {
    if (!photo) return
    abandonScan()
    const run = scanRun.current
    haptic(10)
    setFailure(null)
    setAnalysis(null)
    setSendError(null)
    setTicked(0)
    setStep('scanning')

    const started = Date.now()
    // pace the first checks while the server works
    ;[0, 1, 2].forEach((i) => later(() => setTicked((t) => Math.max(t, i)), 500 + i * 700))

    try {
      const result = await api.analyze(photo.blob, point.lat, point.lng)
      if (run !== scanRun.current) return
      clearTimers()

      const reduced = prefersReducedMotion()
      const stepDelay = reduced ? 0 : 230
      for (let i = 0; i < CHECKS.length; i++) later(() => setTicked(i + 1), stepDelay * i)
      setAnalysis(result)
      const hold = reduced ? 400 : Math.max(900, 1900 - (Date.now() - started))
      later(() => {
        if (run !== scanRun.current) return
        haptic(12)
        setStep('result')
      }, hold)
    } catch (e) {
      if (run !== scanRun.current) return
      clearTimers()
      haptic([30, 50, 30])
      setFailure(scanProblem(e))
    }
  }

  /* ------------------------------------------------------------- submit */

  const submit = async () => {
    if (!analysis || submitting) return
    setSubmitting(true)
    setSendError(null)
    try {
      const res = await api.submit(analysis.analysis_id, note.trim() || null, address)
      haptic([12, 30, 12])
      setSent({ complaint: res.complaint, merged: res.merged })
      setStep('sent')
    } catch (e) {
      setSendError(sendProblem(e))
    } finally {
      setSubmitting(false)
    }
  }

  /* --------------------------------------------------------- navigation */

  const leave = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate('/app')
  }

  /** Back goes back ONE step. Only the step that would throw the photo away
   *  asks first; the others keep the photo, the pin and the note. */
  const goBack = () => {
    if (step === 'sent') return navigate('/app', { replace: true })
    if (step === 'capture') return leave()
    if (step === 'locate') return setConfirmDiscard(true)
    abandonScan()
    setFailure(null)
    setAnalysis(null)
    setSendError(null)
    setStep('locate')
  }

  const discard = () => {
    abandonScan()
    if (photo) URL.revokeObjectURL(photo.previewUrl)
    setPhoto(null)
    setAnalysis(null)
    setFailure(null)
    setNote('')
    setAddress(null)
    setConfirmDiscard(false)
    setStep('capture')
  }

  const openCamera = () => {
    haptic(12)
    cameraRef.current?.click()
  }
  const openGallery = () => galleryRef.current?.click()

  /* -------------------------------------------------------- live region */

  // after each step change the tapped button is gone, so give focus to the new heading
  useEffect(() => {
    if (step === 'capture') return
    const h = document.querySelector<HTMLElement>('main h1, h1')
    if (h) {
      h.setAttribute('tabindex', '-1')
      h.focus({ preventScroll: true })
    }
  }, [step])

  const announce =
    step === 'scanning'
      ? failure
        ? ''
        : 'Checking your photo. This takes a few seconds.'
      : step === 'result' && analysis
        ? `Check finished. ${CATEGORY[analysis.category].label}. How serious: ${sev(analysis.final_severity).level} of 5, ${sev(analysis.final_severity).label}. Goes to ${analysis.department_name}.`
        : step === 'locate'
          ? 'Photo added. Now check where it is.'
          : step === 'sent' && sent
          ? `Report sent. Your reference is ${reference(sent.complaint.id)}.`
          : ''

  /* -------------------------------------------------------------- views */

  return (
    <Screen>
      <AppBar title={TITLES[step]} back onBack={goBack} />

      <div className="px-screen pb-5">
        <StepIndicator steps={STEPS} current={STEP_INDEX[step]} complete={step === 'sent'} />
      </div>

      <p role="status" className="sr-only">
        {announce}
      </p>

      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        tabIndex={-1}
        aria-hidden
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
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          void onFile(file)
        }}
      />

      <AnimatePresence mode="wait" initial={false}>
        {/* ------------------------------------------------------ capture */}
        {step === 'capture' && (
          <motion.div key="capture" {...stepMotion} className="flex flex-1 flex-col">
            <div className="flex-1 px-screen pb-6">
              <p className="max-w-prose text-lede text-ink2">
                One photo is the whole report. We work out what it is, how serious it is and who
                should fix it.
              </p>

              <h2 className="mt-8 text-section text-ink">For a good photo</h2>
              <ul className="mt-3 space-y-3">
                <Tip icon={<FrameCorners size={20} aria-hidden />}>
                  Step back so the whole problem fits in the picture
                </Tip>
                <Tip icon={<Sun size={20} aria-hidden />}>Use daylight, or turn the flash on at night</Tip>
                <Tip icon={<MapPin size={20} aria-hidden />}>
                  Take it where the problem is, so the place comes out right
                </Tip>
              </ul>

              <h2 className="mt-8 text-section text-ink">What you can report</h2>
              <ul className="mt-3 flex flex-wrap gap-2" aria-label="Problems you can report">
                {CATEGORIES.map((c) => (
                  <li key={c}>
                    <CategoryBadge category={c} />
                  </li>
                ))}
              </ul>
            </div>

            <ActionBar className="space-y-2">
              <Button loading={preparing} onClick={openCamera} icon={<Camera size={22} aria-hidden />}>
                Take a photo
              </Button>
              <Button variant="quiet" size="sm" onClick={openGallery} icon={<Images size={20} aria-hidden />}>
                Choose from your photos
              </Button>
            </ActionBar>
          </motion.div>
        )}

        {/* ------------------------------------------------------- locate */}
        {step === 'locate' && photo && (
          <motion.div key="locate" {...stepMotion} className="flex flex-1 flex-col">
            <div className="flex-1 space-y-6 px-screen pb-6">
              {/* the photo, small: this step is about the place */}
              <div className="flex items-center gap-3">
                <img
                  src={photo.previewUrl}
                  alt="Your photo of the problem"
                  className="size-thumb shrink-0 rounded-input border border-line object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-label text-ink">Your photo</p>
                  <p className="text-small text-ink2">Not quite right? Take it again.</p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  full={false}
                  loading={preparing}
                  onClick={openCamera}
                  icon={<ArrowsClockwise size={18} aria-hidden />}
                >
                  Retake
                </Button>
              </div>

              <section aria-labelledby="place-h">
                <h2 id="place-h" className="sr-only">
                  The place
                </h2>
                <div className="overflow-hidden rounded-card border border-line bg-surface">
                  <div className="relative h-56">
                    <PinPicker value={point} onChange={setPoint} recenterTo={recenter} />
                  </div>
                  <div className="flex items-start gap-3 border-t border-line px-4 py-3">
                    <MapPin size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden />
                    <div className="min-w-0 flex-1" aria-live="polite">
                      <p className="text-body font-semibold text-ink">
                        {addressState === 'loading'
                          ? 'Looking up the address…'
                          : (address ?? 'No street address here')}
                      </p>
                      <p className="flex items-center gap-1.5 text-small text-ink2">
                        {locating && <CircleNotch size={14} className="animate-spin" aria-hidden />}
                        {addressState === 'none' && !locating ? 'The pin is what counts. ' : ''}
                        {gpsNote}
                      </p>
                    </div>
                    <IconButton label="Use my current location" onClick={() => void locateMe(true)} className="-mr-2 -mt-1.5 text-primary">
                      <Crosshair size={22} aria-hidden />
                    </IconButton>
                  </div>
                </div>
                <p className="mt-2 text-small text-ink2">Drag the pin, or tap the map, if the spot is wrong.</p>
              </section>

              <TextArea
                label="Anything to add? (optional)"
                helper={`${note.length} of 500 characters`}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                maxLength={500}
                placeholder="Right outside the school gate. A scooter already fell here."
              />
            </div>

            <ActionBar>
              <Button onClick={runScan} disabled={preparing} icon={<SealCheck size={22} aria-hidden />}>
                Check this photo
              </Button>
            </ActionBar>
          </motion.div>
        )}

        {/* ----------------------------------------------------- scanning */}
        {step === 'scanning' && photo && (
          <motion.div key="scanning" {...stepMotion} className="flex flex-1 flex-col">
            <div className="flex-1 px-screen pb-6">
              <ScanFrame src={photo.previewUrl} working={!failure} />

              {failure ? (
                <div role="alert" className="mt-5 rounded-card border border-danger/40 bg-danger-tint p-4">
                  <div className="flex items-start gap-3">
                    <WarningCircle size={24} weight="fill" className="shrink-0 text-danger" aria-hidden />
                    <div className="min-w-0">
                      <p className="text-label text-ink">{failure.title}</p>
                      <p className="mt-1 text-small text-ink2">{failure.body}</p>
                    </div>
                  </div>
                </div>
              ) : (
                <ul className="mt-5 space-y-3">
                  {CHECKS.map((label, i) => (
                    <CheckRow key={label} label={label} done={i < ticked} active={i === ticked}>
                      {i < ticked && analysis && <CheckResult index={i} analysis={analysis} />}
                    </CheckRow>
                  ))}
                </ul>
              )}
            </div>

            <ActionBar className="space-y-2">
              {!failure ? (
                <Button variant="secondary" onClick={goBack}>
                  Cancel
                </Button>
              ) : failure.retry ? (
                <>
                  <Button onClick={runScan} icon={<ArrowsClockwise size={20} aria-hidden />}>
                    Try again
                  </Button>
                  <Button variant="quiet" size="sm" onClick={openCamera} icon={<Camera size={20} aria-hidden />}>
                    Take another photo
                  </Button>
                </>
              ) : (
                <>
                  <Button onClick={openCamera} loading={preparing} icon={<Camera size={22} aria-hidden />}>
                    Take another photo
                  </Button>
                  <Button variant="quiet" size="sm" onClick={openGallery} icon={<Images size={20} aria-hidden />}>
                    Choose from your photos
                  </Button>
                </>
              )}
            </ActionBar>
          </motion.div>
        )}

        {/* ------------------------------------------------------- result */}
        {step === 'result' && analysis && photo && (
          <motion.div key="result" {...stepMotion} className="flex flex-1 flex-col">
            <div className="flex-1 space-y-3 px-screen pb-6">
              <article className="card overflow-hidden">
                <img
                  src={photo.previewUrl}
                  alt={`Your photo of the ${CATEGORY[analysis.category].label.toLowerCase()}`}
                  className="aspect-wide w-full object-cover"
                />
                <div className="p-4">
                  <p className="text-small text-ink2">We found</p>
                  <h2 className="text-section text-ink">{CATEGORY[analysis.category].label}</h2>

                  <p className="mt-4 text-small text-ink2">How serious</p>
                  <SeverityMeter value={analysis.final_severity} className="mt-1.5" />
                  <p className="mt-2 text-body text-ink">{whySentence(analysis)}</p>

                  <div className="mt-4 border-t border-line pt-3">
                    <p className="text-small text-ink2">Goes to</p>
                    <p className="text-body font-semibold text-ink">{analysis.department_name}</p>
                  </div>
                </div>
              </article>

              {analysis.duplicate && (
                <div className="flex items-start gap-3 rounded-card bg-primary-tint p-4">
                  <Users size={22} className="mt-0.5 shrink-0 text-primary" aria-hidden />
                  <p className="text-body text-ink">
                    <span className="font-semibold">
                      <span className="num">{analysis.duplicate.report_count}</span>{' '}
                      {analysis.duplicate.report_count === 1 ? 'neighbour has' : 'neighbours have'} already
                      reported this.
                    </span>{' '}
                    Your photo joins their report, so it moves up the list.
                  </p>
                </div>
              )}

              <div className="card flex items-start gap-3 p-4">
                <MapPin size={20} className="mt-0.5 shrink-0 text-ink2" aria-hidden />
                <div className="min-w-0">
                  <p className="text-body text-ink">{address ?? 'Pinned on the map'}</p>
                  {note.trim() && <p className="mt-1 text-small text-ink2">Your note: {note.trim()}</p>}
                  <TextLink onClick={goBack}>Change the photo or place</TextLink>
                </div>
              </div>
            </div>

            <ActionBar>
              {sendError && (
                <p role="alert" className="mb-3 flex items-start gap-2 text-small text-danger">
                  <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
                  {sendError}
                </p>
              )}
              <Button
                loading={submitting}
                onClick={submit}
                icon={<PaperPlaneTilt size={20} aria-hidden />}
              >
                {analysis.duplicate ? 'Add my report' : 'Send this report'}
              </Button>
            </ActionBar>
          </motion.div>
        )}

        {/* --------------------------------------------------------- sent */}
        {step === 'sent' && sent && (
          <motion.div key="sent" {...stepMotion} className="flex flex-1 flex-col">
            <SentView sent={sent} department={analysis?.department_name} />
            <ActionBar className="space-y-2">
              <Link
                to={`/app/complaint/${sent.complaint.id}`}
                replace
                className="inline-flex min-h-control w-full items-center justify-center gap-2 rounded-input bg-primary px-5 text-body font-semibold text-on-primary press focus-ring hover:bg-primary-hover"
              >
                Track this report
              </Link>
              <Link
                to="/app"
                replace
                className="inline-flex min-h-control-sm w-full items-center justify-center rounded-input px-4 text-label text-ink2 press focus-ring hover:bg-fill hover:text-ink"
              >
                Back to home
              </Link>
            </ActionBar>
          </motion.div>
        )}
      </AnimatePresence>

      <Sheet
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title="Start again?"
        description="Your photo, the pin and your note will be cleared."
        footer={
          <div className="space-y-2">
            <Button variant="danger" onClick={discard}>
              Discard and start again
            </Button>
            <Button variant="secondary" onClick={() => setConfirmDiscard(false)}>
              Keep editing
            </Button>
          </div>
        }
      >
        <p className="px-screen pb-2 text-body text-ink2">
          To fix only the photo, use Retake instead. It keeps the place and the note.
        </p>
      </Sheet>
    </Screen>
  )
}

/* ------------------------------------------------------------- pieces */

function Tip({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-fill text-ink2">{icon}</span>
      <span className="pt-1.5 text-body text-ink">{children}</span>
    </li>
  )
}

/** The photo under analysis, inside a yellow corner-bracket reticle. While the
 *  AI works, a scan line sweeps it; under reduced motion the line is replaced
 *  by a still "Analysing" label (DESIGN.md, Motion). */
function ScanFrame({ src, working }: { src: string; working: boolean }) {
  const reduce = useReducedMotion()
  return (
    <div className="relative overflow-hidden rounded-card border border-line bg-media">
      <img src={src} alt="Your photo, being checked" className="aspect-photo w-full object-cover" />
      {working && (
        <>
          <span aria-hidden className="pointer-events-none absolute inset-3">
            <span className="absolute left-0 top-0 size-6 rounded-tl-tag border-l-3 border-t-3 border-yellow" />
            <span className="absolute right-0 top-0 size-6 rounded-tr-tag border-r-3 border-t-3 border-yellow" />
            <span className="absolute bottom-0 left-0 size-6 rounded-bl-tag border-b-3 border-l-3 border-yellow" />
            <span className="absolute bottom-0 right-0 size-6 rounded-br-tag border-b-3 border-r-3 border-yellow" />
          </span>
          {!reduce && <span aria-hidden className="absolute inset-x-0 h-0.5 animate-sweep bg-yellow" />}
          <span
            aria-hidden
            className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-media/75 px-2.5 py-1 text-caption text-on-media"
          >
            {reduce ? null : <CircleNotch size={14} className="animate-spin" />}
            Analysing…
          </span>
        </>
      )}
    </div>
  )
}

function CheckRow({
  label,
  done,
  active,
  children,
}: {
  label: string
  done: boolean
  active: boolean
  children?: ReactNode
}) {
  return (
    <li className="flex items-start gap-3">
      <span
        className={cn(
          'mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors duration-base ease-out',
          done ? 'border-primary bg-primary text-on-primary' : 'border-line2 bg-surface text-ink2',
        )}
        aria-hidden
      >
        {done ? (
          <Check size={13} weight="bold" />
        ) : active ? (
          <CircleNotch size={13} weight="bold" className="animate-spin" />
        ) : null}
      </span>
      <div className="min-w-0">
        <span className={cn('block text-body', done ? 'text-ink' : 'text-ink2')}>
          <span className="sr-only">{done ? 'Done: ' : active ? 'Working: ' : 'Waiting: '}</span>
          {label}
        </span>
        {children}
      </div>
    </li>
  )
}

function CheckResult({ index, analysis }: { index: number; analysis: Analysis }) {
  const s = analysis.near_sensitive_place
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: dur.fast, ease }}
      className="mt-0.5 block text-small text-ink2"
    >
      {index === 0 && CATEGORY[analysis.category].label}
      {index === 1 && <SeverityMeter value={analysis.final_severity} compact className="mt-1" />}
      {index === 2 &&
        (s.found
          ? `${s.items[0].name}, ${s.items[0].distance_m} m away`
          : s.checked
            ? 'Nothing sensitive within 200 m'
            : 'We will finish this check shortly')}
      {index === 3 &&
        (analysis.duplicate
          ? `Matches a report ${analysis.duplicate.distance_m} m away`
          : 'This is a new report')}
    </motion.div>
  )
}

/**
 * The success moment: calm, not confetti. The ticket with its quotable
 * reference fades up; that number is what the person actually needs next.
 */
function SentView({
  sent,
  department,
}: {
  sent: { complaint: Complaint; merged: boolean }
  department?: string
}) {
  const c = sent.complaint
  return (
    <div className="flex-1 px-screen pb-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: dur.slow, ease }}
        className="mb-5 rounded-lg bg-card px-6 py-3"
      >
        <ReportSentIllustration className="mx-auto max-w-[16rem]" />
      </motion.div>
      <div className="flex items-start gap-3">
        <div className="min-w-0">
          <h2 className="text-section text-ink">
            {sent.merged ? 'Added to an open report' : 'Thank you, it’s with the city'}
          </h2>
          <p className="mt-1 text-body text-ink2">
            {sent.merged
              ? `${c.report_count} people have now reported this, so it moves up the list.`
              : department
                ? `${department} has it now.`
                : 'It is on its way to the right team.'}
          </p>
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: dur.slow, ease, delay: 0.08 }}
        className="mt-6"
      >
        <TicketStub reference={reference(c.id)} category={c.category} severity={c.final_severity} status={c.status}>
          <p className="mt-3 text-small text-ink2">Quote this reference if you call the city about it.</p>
        </TicketStub>
      </motion.div>

      <p className="mt-6 flex items-start gap-3 text-body text-ink2">
        <Bell size={20} className="mt-0.5 shrink-0" aria-hidden />
        We’ll tell you here when it is checked, assigned and fixed.
      </p>
    </div>
  )
}
