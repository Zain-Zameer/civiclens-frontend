import { CheckCircle, EnvelopeSimple } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { ActionBar, Button, TextLink } from '../components/bits'
import { authProblem } from '../components/citizen/messages'
import { OtpInput } from '../components/OtpInput'
import { AppBar, Screen } from '../components/shell'
import { useAuth } from '../lib/store'
import { supabase } from '../lib/supabase'
import { dur, ease, haptic } from '../lib/ui'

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
    <Screen>
      <AppBar
        title={done ? 'Email confirmed' : 'Enter your code'}
        large
        back={!done}
        onBack={() => navigate(from, { replace: true })}
      />

      <AnimatePresence mode="wait" initial={false}>
        {done ? (
          <motion.div
            key="done"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: dur.slow, ease }}
            className="flex flex-1 flex-col items-center justify-center px-screen pb-20 text-center"
          >
            <span className="grid size-20 place-items-center rounded-full bg-primary-tint text-primary" aria-hidden>
              <CheckCircle size={44} />
            </span>
            <p role="status" className="mt-6 text-lede text-ink2">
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
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-input bg-primary-tint text-primary" aria-hidden>
                  <EnvelopeSimple size={24} />
                </span>
                <p className="min-w-0 text-body text-ink2">
                  We sent a 6-digit code to{' '}
                  <span className="break-all font-semibold text-ink">{pendingEmail}</span>.{' '}
                  <TextLink to={from}>Use a different email</TextLink>
                </p>
              </div>

              <div className="mt-8">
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
                <p id="otp-msg" className="mt-3 min-h-6 text-small text-danger" role={error ? 'alert' : undefined}>
                  {error}
                </p>
              </div>

              <p className="text-small text-ink2">No email yet? Look in your spam folder. The code is valid for one hour.</p>
            </div>

            <ActionBar>
              <Button type="submit" loading={busy} disabled={code.length < 6}>
                Confirm
              </Button>
              <p className="mt-1 flex min-h-tap items-center justify-center text-center text-small text-ink2">
                {left > 0 ? (
                  <span>
                    You can ask for a new code in <span className="num font-semibold text-ink">{left}s</span>
                  </span>
                ) : (
                  <TextLink onClick={resend}>{resending ? 'Sending…' : 'Send a new code'}</TextLink>
                )}
              </p>
            </ActionBar>
          </motion.form>
        )}
      </AnimatePresence>
    </Screen>
  )
}
