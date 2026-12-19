import { ArrowLeft, Camera, CaretRight, Check, CircleNotch, X } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { ApiError, api } from '../../lib/api'
import { STATUS_META, TIMELINE, dur, ease, haptic, reference } from '../../lib/ui'
import type { Complaint, Status } from '../../lib/types'
import { cn } from '../../lib/utils'
import { Sheet } from '../Sheet'
import { Button } from '../ui/button'
import { ErrorNote, LabelledTextarea, PillToggle } from './ui'

/** What each step means to an officer (the citizen blurbs speak to residents). */
const OFFICER_BLURB: Record<Status, string> = {
  submitted: 'A resident reported it',
  verified: 'You confirmed the problem is real',
  assigned: 'A crew has the job',
  in_progress: 'Work has started on site',
  resolved: 'Proved with an after photo',
  rejected: 'Closed without work',
}

/** Steps an officer can set by hand. "Fixed" needs the after photo. */
const MANUAL: Status[] = ['verified', 'assigned', 'in_progress']

const QUICK_REASONS = [
  'Duplicate of another report',
  'Not a city problem (private land)',
  'Already fixed when we arrived',
  'Could not find the problem on site',
]

/** Plain words for a failed status change. Raw server text is never shown. */
function failureCopy(e: unknown): string {
  const status = e instanceof ApiError ? e.status : -1
  if (status === 0) return "Couldn't reach the server. Check your connection and try again."
  if (status === 401 || status === 403) return 'Your session has ended. Log in again to change this report.'
  return "Couldn't save the change. Try again in a moment."
}

/**
 * Change status: a vertical stepper. Done steps are ticked, the current step is
 * marked (aria-current="step"), and only forward steps are buttons, so a
 * report can't slide backwards by accident. "Fixed" hands over to the photo
 * check. "Close without work" asks for a reason the resident will see.
 */
export function StatusSheet({
  complaint,
  open,
  onOpenChange,
  onChanged,
  onMarkFixed,
}: {
  complaint: Complaint
  open: boolean
  onOpenChange: (o: boolean) => void
  onChanged: () => void
  onMarkFixed: () => void
}) {
  const [view, setView] = useState<'steps' | 'close'>('steps')
  const [busy, setBusy] = useState<Status | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reason, setReason] = useState('')

  // every opening starts on the stepper, clean
  useEffect(() => {
    if (open) {
      setView('steps')
      setError(null)
      setReason('')
    }
  }, [open])

  const current = Math.max(0, TIMELINE.indexOf(complaint.status))
  const reasonOk = reason.trim().length >= 4

  const move = async (status: Status, note?: string) => {
    setBusy(status)
    setError(null)
    try {
      await api.setStatus(complaint.id, status, note)
      haptic(10)
      toast.success(
        status === 'rejected'
          ? `${reference(complaint.id)} is closed`
          : `${reference(complaint.id)} is now ${STATUS_META[status].label}`,
      )
      onChanged()
      onOpenChange(false)
    } catch (e) {
      setError(failureCopy(e))
    } finally {
      setBusy(null)
    }
  }

  const closing = view === 'close'

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => (busy ? undefined : onOpenChange(o))}
      dismissible={!busy}
      title={closing ? 'Close without work' : 'Change status'}
      description={closing ? 'The resident sees your reason.' : `Now: ${STATUS_META[complaint.status].label}`}
      footer={
        closing ? (
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              className="grow basis-32"
              disabled={!!busy}
              onClick={() => {
                setView('steps')
                setError(null)
              }}
            >
              <ArrowLeft size={20} aria-hidden />
              Back
            </Button>
            <Button
              variant="destructive"
              className="grow basis-40"
              disabled={!reasonOk || busy === 'rejected'}
              aria-busy={busy === 'rejected'}
              onClick={() => void move('rejected', reason.trim())}
            >
              {busy === 'rejected' && <CircleNotch size={20} className="animate-spin" aria-hidden />}
              Close report
            </Button>
          </div>
        ) : undefined
      }
    >
      <div className="px-screen pb-4 pt-2">
        {error && (
          <div className="mb-4">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}

        <AnimatePresence mode="wait" initial={false}>
          {!closing ? (
            <motion.div
              key="steps"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: dur.fast } }}
              transition={{ duration: dur.base, ease }}
            >
              <ol aria-label="Progress of this report">
                {TIMELINE.map((step, i) => {
                  const done = i < current
                  const isCurrent = i === current
                  const forward = i > current
                  const manual = forward && MANUAL.includes(step)
                  const fixStep = step === 'resolved' && forward
                  const last = i === TIMELINE.length - 1
                  const loading = busy === step

                  return (
                    <li
                      key={step}
                      aria-current={isCurrent ? 'step' : undefined}
                      className="relative flex gap-3 pb-3 last:pb-0"
                    >
                      {!last && (
                        <span
                          aria-hidden
                          className={cn('absolute bottom-0 left-2 top-8 -ml-px w-0.5', done ? 'bg-foreground' : 'bg-border')}
                        />
                      )}
                      <span aria-hidden className="relative z-raised mt-3 grid h-5 w-4 shrink-0 place-items-center">
                        {isCurrent ? (
                          <span className="size-4 rounded-full bg-accent ring-4 ring-accent/30" />
                        ) : (
                          <span
                            className={cn(
                              'grid size-3.5 place-items-center rounded-full',
                              done ? 'bg-foreground text-card' : 'bg-border',
                            )}
                          >
                            {done && <Check size={9} weight="bold" />}
                          </span>
                        )}
                      </span>

                      {manual || fixStep ? (
                        <button
                          type="button"
                          disabled={!!busy}
                          aria-busy={loading || undefined}
                          onClick={() => (fixStep ? onMarkFixed() : void move(step))}
                          className={cn(
                            'flex min-h-tap min-w-0 flex-1 items-center gap-3 rounded-md px-4 py-3 text-left press focus-ring',
                            'disabled:cursor-not-allowed disabled:opacity-60',
                            i === current + 1
                              ? 'bg-card ring-2 ring-inset ring-foreground'
                              : 'bg-muted hover:bg-border',
                          )}
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block text-headline text-foreground">
                              {fixStep ? 'Fixed: add the after photo' : `Move to ${STATUS_META[step].label}`}
                            </span>
                            <span className="block text-callout text-muted-foreground">{OFFICER_BLURB[step]}</span>
                          </span>
                          {loading ? (
                            <CircleNotch size={20} className="shrink-0 animate-spin text-foreground" aria-hidden />
                          ) : fixStep ? (
                            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground" aria-hidden>
                              <Camera size={18} />
                            </span>
                          ) : (
                            <CaretRight size={20} className="shrink-0 text-muted-foreground" aria-hidden />
                          )}
                        </button>
                      ) : (
                        <div className="min-w-0 flex-1 py-2">
                          <p
                            className={cn(
                              isCurrent ? 'text-heading text-foreground' : 'text-body font-medium',
                              !isCurrent && (done ? 'text-foreground' : 'text-muted-foreground'),
                            )}
                          >
                            {STATUS_META[step].label}
                            {isCurrent && <span className="text-callout font-normal text-muted-foreground"> · current step</span>}
                            {done && <span className="sr-only"> · done</span>}
                          </p>
                          <p className="text-callout text-muted-foreground">{OFFICER_BLURB[step]}</p>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ol>

              <div className="mt-5 border-t border-border pt-4">
                <Button
                  variant="ghost"
                  className="w-full text-destructive hover:bg-severity-dangerous-tint"
                  disabled={!!busy}
                  onClick={() => {
                    setView('close')
                    setError(null)
                  }}
                >
                  <X size={20} aria-hidden />
                  Close without work…
                </Button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="close"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: dur.fast } }}
              transition={{ duration: dur.base, ease }}
              className="space-y-4"
            >
              <p className="max-w-prose text-body text-muted-foreground">
                Use this when there is nothing for the city to fix. The report leaves the queue and the
                reason goes on its public history.
              </p>
              <div className="flex flex-wrap gap-2 rounded-lg bg-muted p-2" role="group" aria-label="Common reasons">
                {QUICK_REASONS.map((r) => (
                  <PillToggle key={r} active={reason === r} onClick={() => setReason(r)}>
                    {r}
                  </PillToggle>
                ))}
              </div>
              <LabelledTextarea
                label="Reason"
                helper="Required. A short sentence is enough."
                value={reason}
                maxLength={300}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Why is no work needed?"
                required
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Sheet>
  )
}
