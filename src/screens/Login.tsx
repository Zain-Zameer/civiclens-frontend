import { CircleNotch } from '@phosphor-icons/react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { AuthField, FormError } from '@/components/auth/AuthField'
import { ActionArea } from '@/components/citizen/blocks'
import { authProblem } from '@/components/citizen/messages'
import { PasswordToggle } from '@/components/citizen/PasswordToggle'
import { SplashIllustration } from '@/components/illustrations'
import { Screen, Wordmark, useDocumentTitle } from '@/components/shell'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useAuth } from '@/lib/store'
import { supabase } from '@/lib/supabase'
import { haptic } from '@/lib/ui'

/* Log in, redesign v2: wordmark, a small scene, the title, the two fields on
   a white card, and the ink button in the sticky action area. */

export function Login() {
  useDocumentTitle('Log in')
  const navigate = useNavigate()
  const setPendingEmail = useAuth((s) => s.setPendingEmail)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const errors = {
    email: !/\S+@\S+\.\S+/.test(email.trim()) ? 'Please enter an email like you@gmail.com.' : undefined,
    password: password.length === 0 ? 'Please enter your password.' : undefined,
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (errors.email || errors.password || busy) return
    setBusy(true)
    setServerError(null)
    haptic(10)
    const cleanEmail = email.trim().toLowerCase()

    let result: Awaited<ReturnType<typeof supabase.auth.signInWithPassword>>
    try {
      result = await supabase.auth.signInWithPassword({ email: cleanEmail, password })
    } catch (err) {
      setBusy(false)
      setServerError(authProblem((err as Error).message))
      return
    }
    const { data, error } = result

    if (error) {
      setBusy(false)
      if (/not confirmed|email_not_confirmed/i.test(error.message)) {
        setPendingEmail(cleanEmail)
        await supabase.auth.resend({ type: 'signup', email: cleanEmail })
        toast.info('Your email is not confirmed yet. We sent you a new code.')
        navigate('/verify', { replace: true, state: { from: '/login' } })
        return
      }
      haptic([25, 50, 25])
      setServerError(authProblem(error.message))
      return
    }

    const role = (data.user?.app_metadata as { role?: string } | undefined)?.role
    navigate(role === 'official' ? '/official' : '/app', { replace: true })
  }

  return (
    <Screen className="bg-background">
      <form onSubmit={submit} noValidate className="flex flex-1 flex-col">
        <div className="flex-1 px-screen pb-6">
          <div className="pb-4 pt-3 safe-top">
            <Wordmark />
          </div>

          <div className="rounded-lg bg-card px-6 py-2">
            <SplashIllustration className="mx-auto max-w-[13rem]" />
          </div>

          <h1 className="mt-6 text-display text-foreground outline-none">Welcome back</h1>
          <p className="mt-1.5 max-w-prose text-body text-muted-foreground">
            Log in to follow your reports and see what the city has fixed.
          </p>

          <Card className="mt-5 space-y-4 p-5">
            <AuthField
              label="Email"
              type="email"
              inputMode="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setServerError(null)
              }}
              placeholder="you@gmail.com"
              autoComplete="email"
              autoCapitalize="none"
              error={errors.email}
              showErrors={tried}
            />
            <AuthField
              label="Password"
              type={show ? 'text' : 'password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                setServerError(null)
              }}
              autoComplete="current-password"
              error={errors.password}
              showErrors={tried}
              right={<PasswordToggle shown={show} onToggle={() => setShow((v) => !v)} />}
            />
          </Card>
        </div>

        <ActionArea>
          {serverError && <FormError title="Couldn't log you in" body={serverError} />}
          <Button type="submit" size="lg" className="w-full" disabled={busy} aria-busy={busy}>
            {busy && <CircleNotch size={20} className="animate-spin" aria-hidden />}
            Log in
          </Button>
          <p className="mt-2 text-center text-callout text-muted-foreground">
            New here?{' '}
            <Link to="/signup" className="rounded-sm font-semibold text-foreground underline underline-offset-4 focus-ring">
              Create an account
            </Link>
          </p>
        </ActionArea>
      </form>
    </Screen>
  )
}
