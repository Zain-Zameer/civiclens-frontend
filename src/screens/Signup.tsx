import { motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { Button, Field, TextLink } from '../components/bits'
import { Screen, Wordmark } from '../components/shell'
import { useAuth } from '../lib/store'
import { supabase } from '../lib/supabase'
import { cn, ease, haptic } from '../lib/ui'

/* three plain steps: too short → okay → strong */
function strength(pw: string) {
  if (pw.length < 8) return { step: 0, label: 'Too short', color: 'rgb(var(--sev-5))' }
  let score = 1
  if (pw.length >= 12) score++
  if (/[^A-Za-z0-9]/.test(pw) || (/[A-Z]/.test(pw) && /\d/.test(pw))) score++
  const step = Math.min(3, score)
  return {
    step,
    label: step === 1 ? 'Okay' : step === 2 ? 'Good' : 'Strong',
    color: step === 1 ? 'rgb(var(--sev-3))' : step === 2 ? 'rgb(var(--sev-2))' : 'rgb(var(--primary))',
  }
}

function StrengthBar({ value }: { value: string }) {
  const s = useMemo(() => strength(value), [value])
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      transition={{ duration: 0.2, ease }}
      className="overflow-hidden"
    >
      <div className="mt-2 flex items-center gap-2.5">
        <div className="flex flex-1 gap-1.5">
          {[0, 1, 2].map((n) => (
            <span
              key={n}
              className="h-1.5 flex-1 rounded-full transition-colors duration-200"
              style={{ background: n < s.step ? s.color : 'rgb(var(--border))' }}
            />
          ))}
        </div>
        <span className="text-tiny font-semibold" style={{ color: s.color }}>
          {s.label}
        </span>
      </div>
    </motion.div>
  )
}

export function Signup() {
  const navigate = useNavigate()
  const setPendingEmail = useAuth((s) => s.setPendingEmail)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)

  const errors = {
    name: name.trim().length < 2 ? 'Please enter your name.' : undefined,
    email: !/\S+@\S+\.\S+/.test(email.trim()) ? 'Please enter an email like you@gmail.com.' : undefined,
    password: password.length < 8 ? 'Use 8 or more characters.' : undefined,
  }
  const valid = !errors.name && !errors.email && !errors.password

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (!valid || busy) return
    setBusy(true)
    haptic(10)
    const cleanEmail = email.trim().toLowerCase()

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: { data: { full_name: name.trim() } },
    })

    if (error) {
      setBusy(false)
      toast.error(
        /already registered|already exists/i.test(error.message)
          ? 'That email already has an account. Try logging in instead.'
          : error.message,
      )
      return
    }

    setPendingEmail(cleanEmail)

    if (data.session) {
      toast.success('Welcome to CivicLens')
      navigate('/app', { replace: true })
      return
    }
    navigate('/verify', { replace: true })
  }

  return (
    <Screen className="px-screen">
      <div className="pb-6 pt-4 safe-top">
        <Wordmark />
      </div>

      <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col pb-8">
        <h1 className="text-title text-ink">Create your account</h1>
        <p className="mt-2 text-body text-ink2">
          We will email you a 6-digit code to check it is you.
        </p>

        <div className="mt-7 space-y-5">
          <Field
            label="Full name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Priya Sharma"
            autoComplete="name"
            error={errors.name}
            showErrors={tried}
          />
          <Field
            label="Email"
            type="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@gmail.com"
            autoComplete="email"
            error={errors.email}
            showErrors={tried}
          />
          <div>
            <Field
              label="Password"
              type={show ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              helper="Use 8 or more characters"
              error={errors.password}
              showErrors={tried}
              right={
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  className="rounded px-2 py-2 text-small font-semibold text-primary press focus-ring"
                >
                  {show ? 'Hide' : 'Show'}
                </button>
              }
            />
            {password.length > 0 && <StrengthBar value={password} />}
          </div>
        </div>

        <div className={cn('mt-auto pt-8')}>
          <Button type="submit" loading={busy}>
            Send my code
          </Button>
          <p className="mt-3 text-small text-ink2">
            Your photos are used only to get the problem fixed. Reports appear on the public map;
            your email never does.
          </p>
          <p className="mt-5 text-center text-body text-ink2">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-primary underline-offset-2 active:underline">
              Log in
            </Link>
          </p>
        </div>
      </form>
    </Screen>
  )
}

export { StrengthBar }
