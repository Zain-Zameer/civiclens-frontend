import { ArrowClockwise, ArrowLeft, Camera, CheckCircle, CircleNotch, SealCheck, WarningCircle } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'

import { ApiError, api } from '../../lib/api'
import { preparePhoto } from '../../lib/photo'
import { CATEGORY, dur, ease, haptic, prefersReducedMotion } from '../../lib/ui'
import type { Complaint, VerifyResult } from '../../lib/types'
import { cn } from '../../lib/utils'
import { BeforeAfter, CompareScan } from '../BeforeAfter'
import { Sheet } from '../Sheet'
import { Button } from '../ui/button'
import { ErrorNote, LabelledTextarea } from './ui'

type Phase =
  | { k: 'pick' }
  | { k: 'checking'; preview: string }
  | { k: 'outcome'; preview: string; res: VerifyResult }
  | { k: 'error'; preview: string | null; title: string; body: string; next: 'retry' | 'repick' | 'close' }
  | { k: 'override'; back: Phase }

/** Keep the scan on screen long enough to read as "checking", not a flicker. */
const MIN_SCAN_MS = 1800

/** Plain words for a failed check. Raw server messages are never shown. */
function errorCopy(e: unknown): { title: string; body: string; next: 'retry' | 'close' } {
  const status = e instanceof ApiError ? e.status : -1
  if (status === 0)
    return {
      title: "Couldn't reach the server",
      body: 'Your photo is kept. Check your connection, then try again.',
      next: 'retry',
    }
  if (status === 409)
    return {
      title: 'This report is already closed',
      body: 'Someone fixed or closed it while you were here. Close this sheet to see its latest state.',
      next: 'close',
    }
  if (status === 503)
    return {
      title: 'The photo check is busy',
      body: 'Try again in a minute. If it keeps failing and you saw the repair yourself, mark it fixed with a note.',
      next: 'retry',
    }
  if (status === 401 || status === 403)
    return { title: 'Your session has ended', body: 'Log in again to mark this report as fixed.', next: 'close' }
  return {
    title: "Couldn't check the photo",
    body: 'Something went wrong on our side. Try again, or choose another photo of the same spot.',
    next: 'retry',
  }
}

/** 0..1 to words an officer can repeat to a resident. */
function likelihood(p: number): string {
  if (p >= 0.85) return 'Very likely'
  if (p >= 0.65) return 'Likely'
  if (p >= 0.4) return 'Unsure'
  return 'Unlikely'
}

function confidenceWord(score: number): string {
  if (score >= 0.8) return 'high'
  if (score >= 0.6) return 'fair'
  return 'low'
}

/**
 * The fix-proof sheet: pick a photo → the AI compares (sheet locked) →
 * outcome with a before/after slider and a plain-words verdict, or an error
 * with a way out. Overriding the AI is a second step that needs a note.
 */
export function FixProofSheet({
  complaint,
  open,
  onOpenChange,
  onSettled,
}: {
  complaint: Complaint
  open: boolean
  onOpenChange: (o: boolean) => void
  /** refetch the report, its history and its proof */
  onSettled: () => void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const blobRef = useRef<Blob | null>(null)
  const timer = useRef<number | null>(null)
  const [phase, setPhase] = useState<Phase>({ k: 'pick' })
  const [announce, setAnnounce] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [overrideError, setOverrideError] = useState<string | null>(null)

  const before = complaint.cover_image_url
  const what = CATEGORY[complaint.category].short.toLowerCase()

  useEffect(() => {
    if (open) {
      setPhase({ k: 'pick' })
      setAnnounce('')
      setNote('')
      setOverrideError(null)
      blobRef.current = null
    }
  }, [open])

  useEffect(() => () => void (timer.current && window.clearTimeout(timer.current)), [])

  const check = async (blob: Blob, preview: string) => {
    setPhase({ k: 'checking', preview })
    setAnnounce('Comparing the two photos…')
    const started = Date.now()
    try {
      const res = await api.verify(complaint.id, blob)
      const hold = prefersReducedMotion() ? 0 : Math.max(0, MIN_SCAN_MS - (Date.now() - started))
      timer.current = window.setTimeout(() => {
        setPhase({ k: 'outcome', preview, res })
        haptic(res.verified ? [12, 30, 12] : [30, 50, 30])
        setAnnounce(
          res.verified
            ? `Fixed and verified. Confidence ${Math.round(res.verification_score * 100)} percent.`
            : 'Not accepted. The problem may still be there, or this may not be the same place.',
        )
        onSettled()
      }, hold)
    } catch (e) {
      const copy = errorCopy(e)
      setPhase({ k: 'error', preview, ...copy })
      setAnnounce(copy.title)
      haptic([30, 50, 30])
      if (e instanceof ApiError && e.status === 409) onSettled()
    }
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    haptic(10)
    try {
      const prepared = await preparePhoto(file)
      blobRef.current = prepared.blob
      await check(prepared.blob, prepared.previewUrl)
    } catch {
      setPhase({
        k: 'error',
        preview: null,
        title: "Couldn't read that photo",
        body: 'Choose another photo, or take a new one with the camera.',
        next: 'repick',
      })
      setAnnounce("Couldn't read that photo")
    }
  }

  const pick = () => fileRef.current?.click()

  const override = async () => {
    setSaving(true)
    setOverrideError(null)
    try {
      await api.forceResolve(complaint.id, note.trim())
      haptic(10)
      toast.success('Marked as fixed', { description: 'Your note is on the report’s history.' })
      onSettled()
      onOpenChange(false)
    } catch (e) {
      const status = e instanceof ApiError ? e.status : -1
      setOverrideError(
        status === 0
          ? "Couldn't reach the server. Your note is kept; check your connection and try again."
          : "Couldn't mark it as fixed. Your note is kept; try again in a moment.",
      )
    } finally {
      setSaving(false)
    }
  }

  const locked = phase.k === 'checking' || saving
  const noteOk = note.trim().length >= 8

  /* ---------------------------------------------------------- footer */
  let footer: ReactNode = null
  if (phase.k === 'pick') {
    footer = (
      <Button className="w-full" onClick={pick}>
        <Camera size={20} aria-hidden />
        Take or choose a photo
      </Button>
    )
  } else if (phase.k === 'outcome' && phase.res.verified) {
    footer = (
      <Button className="w-full" onClick={() => onOpenChange(false)}>
        Done
      </Button>
    )
  } else if (phase.k === 'outcome') {
    footer = (
      <div className="space-y-2">
        <Button className="w-full" onClick={pick}>
          <Camera size={20} aria-hidden />
          Take another photo
        </Button>
        <Button variant="ghost" className="w-full" onClick={() => setPhase({ k: 'override', back: phase })}>
          Mark as fixed anyway…
        </Button>
      </div>
    )
  } else if (phase.k === 'error') {
    const retry = phase.next === 'retry' && blobRef.current && phase.preview
    footer =
      phase.next === 'retry' ? (
      <div className="space-y-2">
        {retry ? (
          <Button className="w-full" onClick={() => void check(blobRef.current!, phase.preview!)}>
            <ArrowClockwise size={20} aria-hidden />
            Try again
          </Button>
        ) : null}
        <Button variant={retry ? 'outline' : 'default'} className="w-full" onClick={pick}>
          <Camera size={20} aria-hidden />
          Choose another photo
        </Button>
        <Button variant="ghost" className="w-full" onClick={() => setPhase({ k: 'override', back: phase })}>
          Mark as fixed anyway…
        </Button>
      </div>
    ) : phase.next === 'repick' ? (
      <Button className="w-full" onClick={pick}>
        <Camera size={20} aria-hidden />
        Choose another photo
      </Button>
    ) : (
      <Button variant="outline" className="w-full" onClick={() => onOpenChange(false)}>
        Close
      </Button>
    )
  } else if (phase.k === 'override') {
    footer = (
      <div className="flex flex-wrap gap-3">
        <Button
          variant="outline"
          className="grow basis-32"
          disabled={saving}
          onClick={() => {
            setOverrideError(null)
            setPhase(phase.back)
          }}
        >
          <ArrowLeft size={20} aria-hidden />
          Back
        </Button>
        <Button className="grow basis-40" disabled={!noteOk || saving} aria-busy={saving} onClick={() => void override()}>
          {saving && <CircleNotch size={20} className="animate-spin" aria-hidden />}
          Mark as fixed
        </Button>
      </div>
    )
  }

  return (
    <>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          // clear it so picking the same photo again still fires
          e.target.value = ''
          void onFile(file)
        }}
      />

      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        dismissible={!locked}
        title={phase.k === 'override' ? 'Mark as fixed without the check' : 'Mark as fixed'}
        description={
          phase.k === 'pick'
            ? 'Add an "after" photo. The AI checks the problem is gone and that it is the same place.'
            : undefined
        }
        footer={footer}
      >
        {/* one live region for the whole flow, so the verdict is announced */}
        <p role="status" aria-live="polite" className="sr-only">
          {announce}
        </p>

        <div className="px-screen pb-4 pt-2">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={phase.k}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: dur.fast } }}
              transition={{ duration: dur.slow, ease }}
            >
              {phase.k === 'pick' && (
                <div>
                  {before ? (
                    <div className="relative overflow-hidden rounded-md bg-media">
                      <img
                        src={before}
                        alt={`The resident's photo of the ${what}, for lining up your after photo`}
                        className="aspect-photo w-full object-cover"
                      />
                      <span className="absolute left-3 top-3 rounded-full bg-card px-3 py-1 text-caption font-medium text-foreground">
                        Before
                      </span>
                    </div>
                  ) : null}
                  <p className="mt-3 max-w-prose text-body text-muted-foreground">
                    Stand roughly where this photo was taken and frame the same spot, in daylight if you can.
                  </p>
                </div>
              )}

              {phase.k === 'checking' && (
                <div>
                  <CompareScan before={before ?? phase.preview} after={phase.preview} />
                  <p className="mt-4 text-headline text-foreground">Comparing the two photos…</p>
                  <p className="mt-0.5 text-callout text-muted-foreground">This takes a few seconds. Keep this sheet open.</p>
                </div>
              )}

              {phase.k === 'outcome' && (
                <Outcome res={phase.res} before={before} what={what} />
              )}

              {phase.k === 'error' && (
                <div role="alert">
                  {phase.preview && (
                    <img
                      src={phase.preview}
                      alt="Your after photo"
                      className="aspect-photo w-full rounded-md object-cover"
                    />
                  )}
                  <div className={cn('flex items-start gap-3 rounded-lg bg-severity-dangerous-tint p-4', phase.preview && 'mt-3')}>
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-card text-destructive">
                      <WarningCircle size={24} weight="fill" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-headline text-foreground">{phase.title}</h3>
                      <p className="mt-1 max-w-prose text-callout text-foreground/80">{phase.body}</p>
                    </div>
                  </div>
                </div>
              )}

              {phase.k === 'override' && (
                <div className="space-y-4">
                  {overrideError && <ErrorNote>{overrideError}</ErrorNote>}
                  <p className="max-w-prose text-body text-muted-foreground">
                    Use this only when you have seen the repair yourself. The report is marked as fixed without
                    the AI check, and your note goes on its public history.
                  </p>
                  <LabelledTextarea
                    label="What did you see on site?"
                    helper="Required, at least a short sentence."
                    value={note}
                    maxLength={400}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g. Crew filled and sealed the pothole this morning. Checked on site."
                    required
                  />
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </Sheet>
    </>
  )
}

/* ------------------------------------------------------------ outcome */

function Outcome({ res, before, what }: { res: VerifyResult; before: string | null; what: string }) {
  const gone = 1 - res.issue_confidence
  const same = res.same_place_similarity
  const pct = Math.round(res.verification_score * 100)

  return (
    <div>
      {/* data-vaul-no-drag: a sideways drag on the slider must not move the sheet */}
      {before ? (
        <div data-vaul-no-drag>
          <BeforeAfter before={before} after={res.after_image_url} />
        </div>
      ) : (
        <img src={res.after_image_url} alt="Your after photo" className="aspect-photo w-full rounded-md object-cover" />
      )}

      <div
        className={cn(
          'mt-3 rounded-lg p-4',
          res.verified ? 'bg-card ring-2 ring-inset ring-foreground' : 'bg-severity-dangerous-tint',
        )}
      >
        <div className="flex items-start gap-3">
          <motion.span
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: dur.slow, ease }}
            className={cn(
              'grid size-11 shrink-0 place-items-center rounded-full',
              res.verified ? 'bg-primary text-primary-foreground' : 'bg-card text-destructive',
            )}
          >
            {res.verified ? (
              <SealCheck size={24} weight="fill" aria-hidden />
            ) : (
              <WarningCircle size={24} weight="fill" aria-hidden />
            )}
          </motion.span>
          <div className="min-w-0">
            <h3 className="text-heading text-foreground">{res.verified ? 'Fixed and verified' : 'Not accepted yet'}</h3>
            <p className={cn('mt-0.5 text-callout', res.verified ? 'text-muted-foreground' : 'text-foreground/80')}>
              {res.verified
                ? 'The report is now marked as fixed and the resident is told.'
                : 'The report stays open. Try a clearer photo of the same spot.'}
            </p>
          </div>
        </div>

        <dl className="mt-4 space-y-2.5 border-t border-border pt-3">
          <Verdict ok={gone >= 0.5} label={`The ${what} is gone`} value={likelihood(gone)} />
          <Verdict ok={same >= 0.6} label="Same place as the report" value={likelihood(same)} />
          <div className="flex items-baseline justify-between gap-3 text-callout">
            {/* on the red tint, muted grey drops under 4.5:1, so use ink at 80% */}
            <dt className={res.verified ? 'text-muted-foreground' : 'text-foreground/80'}>Overall confidence</dt>
            <dd className="font-semibold text-foreground">
              <span className="num">{pct}%</span>, {confidenceWord(res.verification_score)}
            </dd>
          </div>
        </dl>
      </div>

      {res.ai_notes && (
        <p className="mt-3 max-w-prose rounded-md bg-muted p-3 text-callout text-muted-foreground">
          <span className="font-semibold text-foreground">What the AI saw: </span>
          {res.ai_notes}
        </p>
      )}
    </div>
  )
}

function Verdict({ ok, label, value }: { ok: boolean; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 text-callout">
      <dt className="flex min-w-0 items-center gap-2 text-foreground">
        {ok ? (
          <CheckCircle size={20} weight="fill" className="shrink-0 text-foreground" aria-hidden />
        ) : (
          <WarningCircle size={20} weight="fill" className="shrink-0 text-destructive" aria-hidden />
        )}
        {label}
      </dt>
      <dd className={cn('shrink-0 font-semibold', ok ? 'text-foreground' : 'text-destructive')}>{value}</dd>
    </div>
  )
}
