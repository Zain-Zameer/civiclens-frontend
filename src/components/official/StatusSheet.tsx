import { ArrowLeft, Camera, CaretRight, Check, CircleNotch, X } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { ApiError, api } from '../../lib/api'
import { STATUS_META, TIMELINE, cn, dur, ease, haptic, reference } from '../../lib/ui'
import type { Complaint, Status } from '../../lib/types'
import { Button, TextArea } from '../bits'
import { Sheet } from '../Sheet'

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
              variant="secondary"
              full={false}
              className="grow basis-32"
              disabled={!!busy}
              icon={<ArrowLeft size={20} aria-hidden />}
              onClick={() => {
                setView('steps')
                setError(null)
              }}
            >
              Back
            </Button>
            <Button
              variant="danger"
              full={false}
              className="grow basis-40"
              disabled={!reasonOk}
              loading={busy === 'rejected'}
              onClick={() => void move('rejected', reason.trim())}
            >
              Close report
            </Button>
          </div>
        ) : undefined
      }
    >
      <div className="px-screen pb-4 pt-2">
        {error && (
          <p role="alert" className="mb-4 rounded-input bg-danger-tint px-4 py-3 text-small text-ink">
            {error}
          </p>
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
                          className={cn('absolute bottom-0 left-3 top-8 -ml-px w-0.5', done ? 'bg-primary' : 'bg-line')}
                        />
                      )}
                      <span
                        aria-hidden
                        className={cn(
                          'relative z-raised mt-2.5 grid size-6 shrink-0 place-items-center rounded-full border-2',
                          done && 'border-primary bg-primary text-on-primary',
                          isCurrent && 'border-primary bg-surface',
                          forward && 'border-line2 bg-surface',
                        )}
                      >
                        {done && <Check size={14} weight="bold" />}
                        {isCurrent && <span className="size-2.5 rounded-full bg-primary" />}
                      </span>

                      {manual || fixStep ? (
                        <button
                          type="button"
                          disabled={!!busy}
                          aria-busy={loading || undefined}
                          onClick={() => (fixStep ? onMarkFixed() : void move(step))}
                          className={cn(
                            'flex min-h-tap min-w-0 flex-1 items-center gap-3 rounded-input border-1.5 px-4 py-2.5 text-left press focus-ring',
                            'disabled:cursor-not-allowed',
                            i === current + 1 ? 'border-primary bg-primary-tint' : 'border-line2 bg-surface hover:bg-fill',
                          )}
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block text-label text-ink">
                              {fixStep ? 'Fixed: add the after photo' : `Move to ${STATUS_META[step].label}`}
                            </span>
                            <span className="block text-small text-ink2">{OFFICER_BLURB[step]}</span>
                          </span>
                          {loading ? (
                            <CircleNotch size={20} className="shrink-0 animate-spin text-primary" aria-hidden />
                          ) : fixStep ? (
                            <Camera size={20} className="shrink-0 text-primary" aria-hidden />
                          ) : (
                            <CaretRight size={20} className="shrink-0 text-ink2" aria-hidden />
                          )}
                        </button>
                      ) : (
                        <div className="min-w-0 flex-1 py-2">
                          <p className={cn('text-label', isCurrent || done ? 'text-ink' : 'text-ink2')}>
                            {STATUS_META[step].label}
                            {isCurrent && <span className="font-normal text-ink2"> · current step</span>}
                            {done && <span className="sr-only"> · done</span>}
                          </p>
                          <p className="text-small text-ink2">{OFFICER_BLURB[step]}</p>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ol>

              <div className="mt-6 border-t border-line pt-4">
                <Button
                  variant="quiet"
                  disabled={!!busy}
                  icon={<X size={20} aria-hidden />}
                  onClick={() => {
                    setView('close')
                    setError(null)
                  }}
                >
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
              <p className="max-w-prose text-body text-ink2">
                Use this when there is nothing for the city to fix. The report leaves the queue and the
                reason goes on its public history.
              </p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Common reasons">
                {QUICK_REASONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={reason === r}
                    onClick={() => setReason(r)}
                    className={cn(
                      'inline-flex min-h-tap items-center rounded-full border px-4 text-left text-label press focus-ring',
                      reason === r
                        ? 'border-primary bg-primary-tint text-primary'
                        : 'border-line2 bg-surface text-ink2 hover:bg-fill',
                    )}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <TextArea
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
