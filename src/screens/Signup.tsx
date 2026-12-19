import { CircleNotch, LockSimple } from '@phosphor-icons/react'
import { motion } from 'framer-motion'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { AuthField, FormError } from '@/components/auth/AuthField'
import { ActionArea } from '@/components/citizen/blocks'
import { authProblem } from '@/components/citizen/messages'
import { PasswordToggle } from '@/components/citizen/PasswordToggle'
import { Screen, Wordmark, useDocumentTitle } from '@/components/shell'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useAuth } from '@/lib/store'
import { supabase } from '@/lib/supabase'
import { dur, ease, haptic } from '@/lib/ui'
import { cn } from '@/lib/utils'

/* Three plain steps after the 8-character minimum. The number of filled
   segments and the word carry the meaning; colour only reinforces it, and the
   word uses the severity inks so it passes AA on the card. */
const STRENGTH = [
  { label: 'Too short', bar: 'bg-severity-dangerous', text: 'text-severity-dangerous' },
  { label: 'Okay', bar: 'bg-severity-medium', text: 'text-severity-medium' },
  { label: 'Good', bar: 'bg-severity-minor', text: 'text-severity-minor' },
  { label: 'Strong', bar: 'bg-foreground', text: 'text-foreground' },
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
              className={cn('h-1.5 flex-1 rounded-full transition-colors duration-base ease-out', n < step ? s.bar : 'bg-border')}
            />
          ))}
        </div>
        <span className={cn('text-caption font-semibold', s.text)} aria-live="polite">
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
    <Screen className="bg-background">
      <form onSubmit={submit} noValidate className="flex flex-1 flex-col">
        <div className="flex-1 px-screen pb-6">
          <div className="pb-6 pt-3 safe-top">
            <Wordmark />
          </div>

          <h1 className="text-display text-foreground outline-none">Create your account</h1>
          <p className="mt-1.5 max-w-prose text-body text-muted-foreground">
            We will email you a 6-digit code to check it is you.
          </p>

          <Card className="mt-5 space-y-4 p-5">
            <AuthField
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
            <AuthField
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
              <AuthField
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
          </Card>

          <p className="mt-4 flex items-start gap-3 px-1 text-callout text-muted-foreground">
            <LockSimple size={18} className="mt-0.5 shrink-0 text-foreground" aria-hidden />
            <span>
              Your photos are used only to get the problem fixed. Reports appear on the public map; your email never
              does.
            </span>
          </p>
        </div>

        <ActionArea>
          {serverError && (
            <FormError
              title={serverError.exists ? 'You already have an account' : "Couldn't create your account"}
              body={serverError.text}
            />
          )}
          <Button type="submit" size="lg" className="w-full" disabled={busy} aria-busy={busy}>
            {busy && <CircleNotch size={20} className="animate-spin" aria-hidden />}
            Send my code
          </Button>
          <p className="mt-2 text-center text-callout text-muted-foreground">
            Already have an account?{' '}
            <Link to="/login" className="rounded-sm font-semibold text-foreground underline underline-offset-4 focus-ring">
              Log in
            </Link>
          </p>
        </ActionArea>
      </form>
    </Screen>
  )
}

export { StrengthBar }
