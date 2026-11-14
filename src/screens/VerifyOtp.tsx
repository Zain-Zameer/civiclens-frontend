import { CheckCircle, EnvelopeSimple } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { Button, TextLink } from '../components/bits'
import { OtpInput } from '../components/OtpInput'
import { AppBar, Screen } from '../components/shell'
import { useAuth } from '../lib/store'
import { supabase } from '../lib/supabase'
import { ease, haptic } from '../lib/ui'

const RESEND_SECONDS = 60

export function VerifyOtp() {
  const navigate = useNavigate()
  const { pendingEmail, setPendingEmail } = useAuth()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [left, setLeft] = useState(RESEND_SECONDS)
  const [done, setDone] = useState(false)
  const submitting = useRef(false)

  useEffect(() => {
    if (!pendingEmail) navigate('/signup', { replace: true })
  }, [pendingEmail, navigate])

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
    if (!pendingEmail || left > 0) return
    haptic(10)
    const { error: err } = await supabase.auth.resend({ type: 'signup', email: pendingEmail })
    if (err) {
      toast.error(
        /rate|limit|seconds/i.test(err.message)
          ? 'Too many emails just now. Please wait a minute and try again.'
          : err.message,
      )
      return
    }
    setLeft(RESEND_SECONDS)
    setCode('')
    setError(null)
    toast.success('A new code is on its way')
  }

  return (
    <Screen className="px-screen">
      <AppBar title="" back sticky={false} onBack={() => navigate('/signup')} />

      <AnimatePresence mode="wait">
        {done ? (
          <motion.div
            key="done"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease }}
            className="flex flex-1 flex-col items-center justify-center pb-20 text-center"
          >
            <span className="grid h-20 w-20 place-items-center rounded-full bg-primary-tint text-primary">
              <CheckCircle size={44} weight="fill" aria-hidden />
            </span>
            <h1 className="mt-6 text-title text-ink">Email confirmed</h1>
            <p className="mt-2 text-body text-ink2">Taking you into CivicLens…</p>
          </motion.div>
        ) : (
          <motion.div key="form" className="flex min-h-0 flex-1 flex-col pb-8">
            <span className="mb-5 grid h-12 w-12 place-items-center rounded-input bg-primary-tint text-primary">
              <EnvelopeSimple size={24} weight="bold" aria-hidden />
            </span>

            <h1 className="text-title text-ink">Enter your code</h1>
            <p className="mt-2 text-body text-ink2">
              We sent a 6-digit code to <span className="font-semibold text-ink">{pendingEmail}</span>{' '}
              · <TextLink onClick={() => navigate('/signup')}>Change</TextLink>
            </p>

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
              />
              <p
                className="mt-3 min-h-[1.4rem] text-small text-danger"
                role={error ? 'alert' : undefined}
              >
                {error}
              </p>
            </div>

            <div className="mt-6">
              <Button loading={busy} disabled={code.length < 6} onClick={() => verify(code)}>
                Confirm
              </Button>
              <p className="mt-4 text-center text-small text-ink2">
                {left > 0 ? (
                  <>
                    You can ask for a new code in <span className="num font-semibold text-ink">{left}s</span>
                  </>
                ) : (
                  <TextLink onClick={resend}>Send a new code</TextLink>
                )}
              </p>
            </div>

            <p className="mt-auto pt-8 text-small text-ink2">
              No email yet? Look in your spam folder. The code is valid for one hour.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </Screen>
  )
}
