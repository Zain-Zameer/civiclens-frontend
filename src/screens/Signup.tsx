import { motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { ActionBar, Button, ErrorState, Field, TextLink } from '../components/bits'
import { authProblem } from '../components/citizen/messages'
import { PasswordToggle } from '../components/citizen/PasswordToggle'
import { Screen, Wordmark, useDocumentTitle } from '../components/shell'
import { useAuth } from '../lib/store'
import { supabase } from '../lib/supabase'
import { cn, dur, ease, haptic } from '../lib/ui'

/* Three plain steps after the 8-character minimum. The number of filled
   segments and the word carry the meaning; colour only reinforces it, and the
   word uses the -ink tone so it passes AA on the page. */
const STRENGTH = [
  { label: 'Too short', bar: 'bg-sev5', text: 'text-sev5-ink' },
  { label: 'Okay', bar: 'bg-sev3', text: 'text-sev3-ink' },
  { label: 'Good', bar: 'bg-sev2', text: 'text-sev2-ink' },
  { label: 'Strong', bar: 'bg-primary', text: 'text-primary' },
] as const

function strength(pw: string) {
  if (pw.length < 8) return 0
  let score = 1
  if (pw.length >= 12) score++
  if (/[^A-Za-z0-9]/.test(pw) || (/[A-Z]/.test(pw) && /\d/.test(pw))) score++
  return Math.min(3, score)
}

function StrengthBar({ value }: { value: string }) {
  const step = useMemo(() => strength(value), [value])
  const s = STRENGTH[step]
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      transition={{ duration: dur.base, ease }}
      className="overflow-hidden"
    >
      <div className="mt-2 flex items-center gap-3">
        <div className="flex flex-1 gap-1.5" aria-hidden>
          {[0, 1, 2].map((n) => (
            <span
              key={n}
              className={cn('h-1.5 flex-1 rounded-full transition-colors duration-base ease-out', n < step ? s.bar : 'bg-line')}
            />
          ))}
        </div>
        <span className={cn('text-tiny font-semibold', s.text)} aria-live="polite">
          <span className="sr-only">Password strength: </span>
          {s.label}
        </span>
      </div>
    </motion.div>
  )
}

export function Signup() {
  useDocumentTitle('Create your account')
  const navigate = useNavigate()
  const setPendingEmail = useAuth((s) => s.setPendingEmail)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [serverError, setServerError] = useState<{ text: string; exists: boolean } | null>(null)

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
    setServerError(null)
    haptic(10)
    const cleanEmail = email.trim().toLowerCase()

    let result: Awaited<ReturnType<typeof supabase.auth.signUp>>
    try {
      result = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: { data: { full_name: name.trim() } },
      })
    } catch (err) {
      setBusy(false)
      setServerError({ text: authProblem((err as Error).message), exists: false })
      return
    }
    const { data, error } = result

    if (error) {
      setBusy(false)
      haptic([25, 50, 25])
      setServerError({
        text: authProblem(error.message),
        exists: /already registered|already exists/i.test(error.message),
      })
      return
    }

    setPendingEmail(cleanEmail)

    if (data.session) {
      toast.success('Welcome to CivicLens')
      navigate('/app', { replace: true })
      return
    }
    navigate('/verify', { replace: true, state: { from: '/signup' } })
  }

  const clear = () => serverError && setServerError(null)

  return (
    <Screen>
      <form onSubmit={submit} noValidate className="flex flex-1 flex-col">
        <div className="flex-1 px-screen pb-6">
          <div className="pb-8 pt-3 safe-top">
            <Wordmark />
          </div>

          <h1 className="text-title text-ink">Create your account</h1>
          <p className="mt-2 max-w-prose text-body text-ink2">
            We will email you a 6-digit code to check it is you.
          </p>

          <div className="mt-8 space-y-5">
            <Field
              label="Full name"
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                clear()
              }}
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
              onChange={(e) => {
                setEmail(e.target.value)
                clear()
              }}
              placeholder="you@gmail.com"
              autoComplete="email"
              autoCapitalize="none"
              error={errors.email}
              showErrors={tried}
            />
            <div>
              <Field
                label="Password"
                type={show ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  clear()
                }}
                autoComplete="new-password"
                helper="Use 8 or more characters"
                error={errors.password}
                showErrors={tried}
                right={<PasswordToggle shown={show} onToggle={() => setShow((v) => !v)} />}
              />
              {password.length > 0 && <StrengthBar value={password} />}
            </div>

            <p className="text-small text-ink2">
              Your photos are used only to get the problem fixed. Reports appear on the public map; your
              email never does.
            </p>
          </div>
        </div>

        <ActionBar>
          {serverError && (
            <ErrorState
              compact
              className="mb-3"
              title={serverError.exists ? 'You already have an account' : "Couldn't create your account"}
              body={serverError.text}
            />
          )}
          <Button type="submit" loading={busy}>
            Send my code
          </Button>
          <p className="mt-1 text-center text-body text-ink2">
            Already have an account? <TextLink to="/login">Log in</TextLink>
          </p>
        </ActionBar>
      </form>
    </Screen>
  )
}

export { StrengthBar }
