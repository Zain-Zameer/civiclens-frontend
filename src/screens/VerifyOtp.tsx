import { Check, CircleNotch, EnvelopeSimple } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { ActionArea, FlowHeader } from '@/components/citizen/blocks'
import { authProblem } from '@/components/citizen/messages'
import { OtpInput } from '@/components/OtpInput'
import { Screen, useDocumentTitle } from '@/components/shell'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useAuth } from '@/lib/store'
import { supabase } from '@/lib/supabase'
import { dur, ease, haptic } from '@/lib/ui'

/* Enter your code, redesign v2: round-back header, the "we sent a code" card,
   six white code boxes, and Confirm + resend in the sticky action area. */

const RESEND_SECONDS = 60

export function VerifyOtp() {
  const navigate = useNavigate()
  const location = useLocation()
  const { pendingEmail, setPendingEmail } = useAuth()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [left, setLeft] = useState(RESEND_SECONDS)
  const [resending, setResending] = useState(false)
  const [done, setDone] = useState(false)
  const submitting = useRef(false)

  // Back returns to the screen that sent the code: Log in (unconfirmed email)
  // or Sign up. A cold start straight onto /verify goes to Log in.
  const from = (location.state as { from?: string } | null)?.from === '/signup' ? '/signup' : '/login'

  useEffect(() => {
    if (!pendingEmail && !done) navigate('/signup', { replace: true })
  }, [pendingEmail, done, navigate])

  useEffect(() => {
    if (left <= 0) return
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(t)
  }, [left])

  const verify = async (token: string) => {
    if (!pendingEmail || submitting.current) return
    submitting.current = true
    setBusy(true)
    setError(null)

    const { data, error: err } = await supabase.auth.verifyOtp({
      email: pendingEmail,
      token,
      type: 'email',
    })

    submitting.current = false
    setBusy(false)

    if (err || !data.session) {
      setError(
        /expired/i.test(err?.message ?? '')
          ? 'That code has expired. Send a new one below.'
          : 'That code is not right. Check the email and type it again.',
      )
      setCode('')
      return
    }

    const session = data.session
    setDone(true)
    haptic([12, 30, 12])
    setPendingEmail(null)
    setTimeout(() => {
      const role = (session.user.app_metadata as { role?: string } | undefined)?.role
      navigate(role === 'official' ? '/official' : '/app', { replace: true })
    }, 1100)
  }

  const resend = async () => {
    if (!pendingEmail || left > 0 || resending) return
    haptic(10)
    setResending(true)
    const { error: err } = await supabase.auth.resend({ type: 'signup', email: pendingEmail })
    setResending(false)
    if (err) {
      setError(authProblem(err.message))
      return
    }
    setLeft(RESEND_SECONDS)
    setCode('')
    setError(null)
    toast.success('A new code is on its way')
  }

  return (
    <Screen className="bg-background">
      {done ? (
        <DoneHeader />
      ) : (
        <FlowHeader title="Enter your code" onBack={() => navigate(from, { replace: true })} />
      )}

      <AnimatePresence mode="wait" initial={false}>
        {done ? (
          <motion.div
            key="done"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: dur.slow, ease }}
            className="flex flex-1 flex-col items-center justify-center px-screen pb-20 text-center"
          >
            <span className="grid size-20 place-items-center rounded-full bg-primary text-primary-foreground" aria-hidden>
              <Check size={40} weight="bold" />
            </span>
            <p role="status" className="mt-6 text-body text-muted-foreground">
              <span className="sr-only">Email confirmed. </span>
              Taking you into CivicLens…
            </p>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            exit={{ opacity: 0, transition: { duration: dur.fast } }}
            className="flex flex-1 flex-col"
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              if (code.length === 6) void verify(code)
            }}
          >
            <div className="flex-1 px-screen pb-6">
              <Card className="flex items-start gap-3 p-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground" aria-hidden>
                  <EnvelopeSimple size={22} weight="fill" />
                </span>
                <p className="min-w-0 text-body text-muted-foreground">
                  We sent a 6-digit code to{' '}
                  <span className="break-all font-semibold text-foreground">{pendingEmail}</span>.{' '}
                  <Link to={from} className="rounded-sm font-semibold text-foreground underline underline-offset-4 focus-ring">
                    Use a different email
                  </Link>
                </p>
              </Card>

              <div className="mt-6">
                <OtpInput
                  value={code}
                  onChange={(v) => {
                    setCode(v)
                    if (error) setError(null)
                  }}
                  onComplete={verify}
                  error={!!error}
                  disabled={busy}
                  describedBy="otp-msg"
                />
                <p id="otp-msg" className="mt-3 min-h-6 text-callout text-destructive" role={error ? 'alert' : undefined}>
                  {error}
                </p>
              </div>

              <p className="text-callout text-muted-foreground">
                No email yet? Look in your spam folder. The code is valid for one hour.
              </p>
            </div>

            <ActionArea>
              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={busy || code.length < 6}
                aria-busy={busy}
              >
                {busy && <CircleNotch size={20} className="animate-spin" aria-hidden />}
                Confirm
              </Button>
              <p className="mt-1 flex min-h-tap items-center justify-center text-center text-callout text-muted-foreground">
                {left > 0 ? (
                  <span>
                    You can ask for a new code in <span className="num font-semibold text-foreground">{left}s</span>
                  </span>
                ) : (
                  <Button type="button" variant="link" className="h-auto text-callout" onClick={resend}>
                    {resending ? 'Sending…' : 'Send a new code'}
                  </Button>
                )}
              </p>
            </ActionArea>
          </motion.form>
        )}
      </AnimatePresence>
    </Screen>
  )
}

/** After a correct code there is nowhere to go back to: title only. */
function DoneHeader() {
  useDocumentTitle('Email confirmed')
  return (
    <header className="z-sticky bg-background px-screen pb-3 pt-[max(env(safe-area-inset-top),0.75rem)]">
      <h1 className="flex h-11 items-center justify-center text-headline text-foreground outline-none">
        Email confirmed
      </h1>
    </header>
  )
}
