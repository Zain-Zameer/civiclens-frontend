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
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { CategoryIcon } from '@/components/bits'
import { ActionArea, FlowHeader } from '@/components/citizen/blocks'
import { scanProblem, sendProblem, type Problem } from '@/components/citizen/messages'
import { StepIndicator } from '@/components/citizen/StepIndicator'
import { TicketCard } from '@/components/citizen/TicketCard'
import { ReportSentIllustration, SplashIllustration } from '@/components/illustrations'
import { PinPicker } from '@/components/MapView'
import { ComplaintSeverity, SeverityBar } from '@/components/severity'
import { Sheet } from '@/components/Sheet'
import { Screen } from '@/components/shell'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { api } from '@/lib/api'
import { currentPosition, preparePhoto, reverseGeocode, type PhotoResult } from '@/lib/photo'
import type { Analysis, Category, Complaint } from '@/lib/types'
import { CATEGORY, dur, ease, haptic, prefersReducedMotion, reference, sev } from '@/lib/ui'
import { lastKnown, remember as rememberPos } from '@/lib/useLocation'
import { cn } from '@/lib/utils'

/* Report flow, redesign v2 (target.md §6). Only the views changed: every
   step, check, timer, retry and announcement below works as before. */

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

  const noteId = useId()

  return (
    <Screen className="bg-background">
      <FlowHeader title={TITLES[step]} onBack={goBack} />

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
            <div className="flex-1 space-y-6 px-screen pb-6">
              <div className="rounded-lg bg-card px-5 pb-5 pt-3">
                <SplashIllustration className="mx-auto max-w-[15rem]" />
                <p className="mt-2 text-balance text-center text-body text-muted-foreground">
                  One photo is the whole report. We work out what it is, how serious it is and who should fix it.
                </p>
              </div>

              <section aria-labelledby="tips-h">
                <h2 id="tips-h" className="mb-3 text-heading text-foreground">
                  For a good photo
                </h2>
                <Card className="divide-y divide-border">
                  <ul>
                    <Tip icon={<FrameCorners size={20} aria-hidden />}>
                      Step back so the whole problem fits in the picture
                    </Tip>
                    <Tip icon={<Sun size={20} aria-hidden />}>Use daylight, or turn the flash on at night</Tip>
                    <Tip icon={<MapPin size={20} aria-hidden />}>
                      Take it where the problem is, so the place comes out right
                    </Tip>
                  </ul>
                </Card>
              </section>

              <section aria-labelledby="kinds-h">
                <h2 id="kinds-h" className="mb-3 text-heading text-foreground">
                  What you can report
                </h2>
                <ul className="flex flex-wrap gap-2" aria-label="Problems you can report">
                  {CATEGORIES.map((c) => (
                    <li
                      key={c}
                      className="inline-flex h-10 items-center gap-2 rounded-full bg-card px-4 text-callout font-medium text-foreground"
                    >
                      <CategoryIcon category={c} size={18} />
                      {CATEGORY[c].short}
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            <ActionArea className="space-y-2">
              <Button size="lg" className="w-full" onClick={openCamera} disabled={preparing} aria-busy={preparing}>
                <BusyIcon busy={preparing} icon={<Camera size={22} aria-hidden />} />
                Take a photo
              </Button>
              <Button variant="ghost" className="w-full" onClick={openGallery}>
                <Images size={20} aria-hidden />
                Choose from your photos
              </Button>
            </ActionArea>
          </motion.div>
        )}

        {/* ------------------------------------------------------- locate */}
        {step === 'locate' && photo && (
          <motion.div key="locate" {...stepMotion} className="flex flex-1 flex-col">
            <div className="flex-1 space-y-4 px-screen pb-6">
              {/* the photo, small: this step is about the place */}
              <Card className="flex items-center gap-3 p-3">
                <img
                  src={photo.previewUrl}
                  alt="Your photo of the problem"
                  className="size-16 shrink-0 rounded-sm object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-headline text-foreground">Your photo</p>
                  <p className="text-callout text-muted-foreground">Not quite right? Take it again.</p>
                </div>
                <Button variant="outline" size="sm" onClick={openCamera} disabled={preparing} aria-busy={preparing}>
                  <BusyIcon busy={preparing} icon={<ArrowsClockwise size={18} aria-hidden />} />
                  Retake
                </Button>
              </Card>

              <section aria-labelledby="place-h">
                <h2 id="place-h" className="sr-only">
                  The place
                </h2>
                <Card className="overflow-hidden p-1.5">
                  <div className="map-quiet relative h-56 overflow-hidden rounded-md">
                    <PinPicker value={point} onChange={setPoint} recenterTo={recenter} />
                  </div>
                  <div className="flex items-center gap-3 px-2.5 pb-2 pt-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-foreground" aria-hidden>
                      <MapPin size={20} weight="fill" />
                    </span>
                    <div className="min-w-0 flex-1" aria-live="polite">
                      <p className="text-headline text-foreground">
                        {addressState === 'loading'
                          ? 'Looking up the address…'
                          : (address ?? 'No street address here')}
                      </p>
                      <p className="flex items-center gap-1.5 text-callout text-muted-foreground">
                        {locating && <CircleNotch size={14} className="animate-spin" aria-hidden />}
                        {addressState === 'none' && !locating ? 'The pin is what counts. ' : ''}
                        {gpsNote}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label="Use my current location"
                      onClick={() => void locateMe(true)}
                    >
                      <Crosshair size={20} aria-hidden />
                    </Button>
                  </div>
                </Card>
                <p className="mt-2 px-1 text-callout text-muted-foreground">
                  Drag the pin, or tap the map, if the spot is wrong.
                </p>
              </section>

              <Card className="p-4">
                <label htmlFor={noteId} className="mb-2 block text-headline text-foreground">
                  Anything to add? <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <Textarea
                  id={noteId}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={3}
                  maxLength={500}
                  placeholder="Right outside the school gate. A scooter already fell here."
                  aria-describedby={`${noteId}-count`}
                />
                <p id={`${noteId}-count`} className="mt-1.5 text-right text-caption text-muted-foreground">
                  <span className="num">{note.length}</span> of 500 characters
                </p>
              </Card>
            </div>

            <ActionArea>
              <Button size="lg" className="w-full" onClick={runScan} disabled={preparing}>
                <SealCheck size={22} aria-hidden />
                Check this photo
              </Button>
            </ActionArea>
          </motion.div>
        )}

        {/* ----------------------------------------------------- scanning */}
        {step === 'scanning' && photo && (
          <motion.div key="scanning" {...stepMotion} className="flex flex-1 flex-col">
            <div className="flex-1 space-y-4 px-screen pb-6">
              <ScanFrame src={photo.previewUrl} working={!failure} />

              {failure ? (
                <div role="alert" className="flex items-start gap-3 rounded-lg bg-severity-dangerous-tint p-4">
                  <WarningCircle size={24} weight="fill" className="shrink-0 text-destructive" aria-hidden />
                  <div className="min-w-0">
                    <p className="text-headline text-foreground">{failure.title}</p>
                    <p className="mt-1 text-callout text-foreground/80">{failure.body}</p>
                  </div>
                </div>
              ) : (
                <Card className="p-1">
                  <ul className="divide-y divide-border">
                    {CHECKS.map((label, i) => (
                      <CheckRow key={label} label={label} done={i < ticked} active={i === ticked}>
                        {i < ticked && analysis && <CheckResult index={i} analysis={analysis} />}
                      </CheckRow>
                    ))}
                  </ul>
                </Card>
              )}
            </div>

            <ActionArea className="space-y-2">
              {!failure ? (
                <Button variant="outline" className="w-full" onClick={goBack}>
                  Cancel
                </Button>
              ) : failure.retry ? (
                <>
                  <Button size="lg" className="w-full" onClick={runScan}>
                    <ArrowsClockwise size={20} aria-hidden />
                    Try again
                  </Button>
                  <Button variant="ghost" className="w-full" onClick={openCamera}>
                    <Camera size={20} aria-hidden />
                    Take another photo
                  </Button>
                </>
              ) : (
                <>
                  <Button size="lg" className="w-full" onClick={openCamera} disabled={preparing} aria-busy={preparing}>
                    <BusyIcon busy={preparing} icon={<Camera size={22} aria-hidden />} />
                    Take another photo
                  </Button>
                  <Button variant="ghost" className="w-full" onClick={openGallery}>
                    <Images size={20} aria-hidden />
                    Choose from your photos
                  </Button>
                </>
              )}
            </ActionArea>
          </motion.div>
        )}

        {/* ------------------------------------------------------- result */}
        {step === 'result' && analysis && photo && (
          <motion.div key="result" {...stepMotion} className="flex flex-1 flex-col">
            <div className="flex-1 space-y-3 px-screen pb-6">
              <article className="overflow-hidden rounded-lg bg-card p-1.5">
                <img
                  src={photo.previewUrl}
                  alt={`Your photo of the ${CATEGORY[analysis.category].label.toLowerCase()}`}
                  className="aspect-wide w-full rounded-md object-cover"
                />
                <div className="px-3.5 pb-3.5 pt-4">
                  <p className="text-callout text-muted-foreground">We found</p>
                  <h2 className="text-heading text-foreground">{CATEGORY[analysis.category].label}</h2>

                  <p className="mt-4 text-callout text-muted-foreground">How serious</p>
                  <SeverityBar value={analysis.final_severity} className="mt-1.5" />
                  <p className="mt-3 text-body text-foreground">{whySentence(analysis)}</p>

                  <div className="mt-4 border-t border-border pt-3">
                    <p className="text-callout text-muted-foreground">Goes to</p>
                    <p className="text-headline text-foreground">{analysis.department_name}</p>
                  </div>
                </div>
              </article>

              {analysis.duplicate && (
                <div className="flex items-start gap-3 rounded-lg bg-accent/25 p-4">
                  <Users size={22} className="mt-0.5 shrink-0 text-foreground" aria-hidden />
                  <p className="text-body text-foreground">
                    <span className="font-semibold">
                      <span className="num">{analysis.duplicate.report_count}</span>{' '}
                      {analysis.duplicate.report_count === 1 ? 'neighbour has' : 'neighbours have'} already
                      reported this.
                    </span>{' '}
                    Your photo joins their report, so it moves up the list.
                  </p>
                </div>
              )}

              <Card className="flex items-start gap-3 p-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-foreground" aria-hidden>
                  <MapPin size={20} weight="fill" />
                </span>
                <div className="min-w-0">
                  <p className="text-headline text-foreground">{address ?? 'Pinned on the map'}</p>
                  {note.trim() && (
                    <p className="mt-0.5 text-callout text-muted-foreground">Your note: {note.trim()}</p>
                  )}
                  <Button variant="link" className="mt-1 h-auto text-callout" onClick={goBack}>
                    Change the photo or place
                  </Button>
                </div>
              </Card>
            </div>

            <ActionArea>
              {sendError && (
                <p role="alert" className="mb-3 flex items-start gap-2 text-callout text-destructive">
                  <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
                  {sendError}
                </p>
              )}
              <Button size="lg" className="w-full" onClick={submit} disabled={submitting} aria-busy={submitting}>
                <BusyIcon busy={submitting} icon={<PaperPlaneTilt size={20} aria-hidden />} />
                {analysis.duplicate ? 'Add my report' : 'Send this report'}
              </Button>
            </ActionArea>
          </motion.div>
        )}

        {/* --------------------------------------------------------- sent */}
        {step === 'sent' && sent && (
          <motion.div key="sent" {...stepMotion} className="flex flex-1 flex-col">
            <SentView sent={sent} department={analysis?.department_name} />
            <ActionArea className="space-y-2">
              <Button asChild size="lg" className="w-full">
                <Link to={`/app/complaint/${sent.complaint.id}`} replace>
                  Track this report
                </Link>
              </Button>
              <Button asChild variant="ghost" className="w-full">
                <Link to="/app" replace>
                  Back to home
                </Link>
              </Button>
            </ActionArea>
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
            <Button variant="destructive" className="w-full" onClick={discard}>
              Discard and start again
            </Button>
            <Button variant="outline" className="w-full" onClick={() => setConfirmDiscard(false)}>
              Keep editing
            </Button>
          </div>
        }
      >
        <p className="px-screen pb-2 text-body text-muted-foreground">
          To fix only the photo, use Retake instead. It keeps the place and the note.
        </p>
      </Sheet>
    </Screen>
  )
}

/* ------------------------------------------------------------- pieces */

/** A button's icon, swapped for a spinner while its action runs. */
function BusyIcon({ busy, icon }: { busy: boolean; icon: ReactNode }) {
  return busy ? <CircleNotch size={20} className="animate-spin" aria-hidden /> : <>{icon}</>
}

function Tip({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3 border-b border-border px-4 py-3.5 last:border-b-0">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-foreground">{icon}</span>
      <span className="text-body text-foreground">{children}</span>
    </li>
  )
}

/** The photo under analysis, inside a yellow corner-bracket reticle. While the
 *  AI works, a scan line sweeps it; under reduced motion the line is replaced
 *  by a still "Analysing" label. */
function ScanFrame({ src, working }: { src: string; working: boolean }) {
  const reduce = useReducedMotion()
  return (
    <div className="relative overflow-hidden rounded-lg bg-media">
      <img src={src} alt="Your photo, being checked" className="aspect-photo w-full object-cover" />
      {working && (
        <>
          <span aria-hidden className="pointer-events-none absolute inset-4">
            <span className="absolute left-0 top-0 size-7 rounded-tl-md border-l-[3px] border-t-[3px] border-accent" />
            <span className="absolute right-0 top-0 size-7 rounded-tr-md border-r-[3px] border-t-[3px] border-accent" />
            <span className="absolute bottom-0 left-0 size-7 rounded-bl-md border-b-[3px] border-l-[3px] border-accent" />
            <span className="absolute bottom-0 right-0 size-7 rounded-br-md border-b-[3px] border-r-[3px] border-accent" />
          </span>
          {!reduce && <span aria-hidden className="absolute inset-x-0 h-0.5 animate-sweep bg-accent" />}
          <span
            aria-hidden
            className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-caption font-medium text-accent-foreground"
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
    <li className="flex items-start gap-3 px-4 py-3">
      <span
        className={cn(
          'mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors duration-base ease-out',
          done
            ? 'border-foreground bg-foreground text-card'
            : active
              ? 'border-foreground bg-card text-foreground'
              : 'border-border-strong bg-card text-muted-foreground',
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
        <span className={cn('block text-body', done || active ? 'text-foreground' : 'text-muted-foreground')}>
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
      className="mt-0.5 block text-callout text-muted-foreground"
    >
      {index === 0 && CATEGORY[analysis.category].label}
      {index === 1 && <ComplaintSeverity value={analysis.final_severity} showLevel />}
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
        className="rounded-lg bg-card px-5 pb-5 pt-3 text-center"
      >
        <ReportSentIllustration className="mx-auto max-w-[15rem]" />
        <h2 className="mt-1 text-heading text-foreground">
          {sent.merged ? 'Added to an open report' : 'Thank you, it’s with the city'}
        </h2>
        <p className="mt-1 text-body text-muted-foreground">
          {sent.merged
            ? `${c.report_count} people have now reported this, so it moves up the list.`
            : department
              ? `${department} has it now.`
              : 'It is on its way to the right team.'}
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: dur.slow, ease, delay: 0.08 }}
        className="mt-3"
      >
        <TicketCard reference={reference(c.id)} category={c.category} severity={c.final_severity} status={c.status}>
          <p className="mt-3 text-callout text-muted-foreground">Quote this reference if you call the city about it.</p>
        </TicketCard>
      </motion.div>

      <p className="mt-3 flex items-start gap-3 rounded-lg bg-card p-4 text-body text-foreground">
        <Bell size={20} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
        We’ll tell you here when it is checked, assigned and fixed.
      </p>
    </div>
  )
}
