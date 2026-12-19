import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { ActionBar, Button, ErrorState, Field, TextLink } from '../components/bits'
import { authProblem } from '../components/citizen/messages'
import { PasswordToggle } from '../components/citizen/PasswordToggle'
import { Screen, Wordmark, useDocumentTitle } from '../components/shell'
import { useAuth } from '../lib/store'
import { supabase } from '../lib/supabase'
import { haptic } from '../lib/ui'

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
    <Screen>
      <form onSubmit={submit} noValidate className="flex flex-1 flex-col">
        <div className="flex-1 px-screen pb-6">
          <div className="pb-8 pt-3 safe-top">
            <Wordmark />
          </div>

          <h1 className="text-title text-ink">Welcome back</h1>
          <p className="mt-2 max-w-prose text-body text-ink2">
            Log in to follow your reports and see what the city has fixed.
          </p>

          <div className="mt-8 space-y-5">
            <Field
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
            <Field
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
          </div>
        </div>

        <ActionBar>
          {serverError && (
            <ErrorState compact className="mb-3" title="Couldn't log you in" body={serverError} />
          )}
          <Button type="submit" loading={busy}>
            Log in
          </Button>
          <p className="mt-1 text-center text-body text-ink2">
            New here? <TextLink to="/signup">Create an account</TextLink>
          </p>
        </ActionBar>
      </form>
    </Screen>
  )
}
