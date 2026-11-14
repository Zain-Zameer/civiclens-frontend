import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { Button, Field } from '../components/bits'
import { Screen, Wordmark } from '../components/shell'
import { useAuth } from '../lib/store'
import { supabase } from '../lib/supabase'
import { haptic } from '../lib/ui'

export function Login() {
  const navigate = useNavigate()
  const setPendingEmail = useAuth((s) => s.setPendingEmail)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)

  const errors = {
    email: !/\S+@\S+\.\S+/.test(email.trim()) ? 'Please enter an email like you@gmail.com.' : undefined,
    password: password.length === 0 ? 'Please enter your password.' : undefined,
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (errors.email || errors.password || busy) return
    setBusy(true)
    haptic(10)
    const cleanEmail = email.trim().toLowerCase()

    const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password })

    if (error) {
      setBusy(false)
      if (/not confirmed|email_not_confirmed/i.test(error.message)) {
        setPendingEmail(cleanEmail)
        await supabase.auth.resend({ type: 'signup', email: cleanEmail })
        toast.info('Your email is not confirmed yet. We sent a new code.')
        navigate('/verify', { replace: true })
        return
      }
      toast.error(
        /invalid login/i.test(error.message)
          ? 'That email and password do not match an account.'
          : error.message,
      )
      return
    }

    const role = (data.user?.app_metadata as { role?: string } | undefined)?.role
    navigate(role === 'official' ? '/official' : '/app', { replace: true })
  }

  return (
    <Screen className="px-screen">
      <div className="pb-6 pt-4 safe-top">
        <Wordmark />
      </div>

      <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col pb-8">
        <h1 className="text-title text-ink">Welcome back</h1>
        <p className="mt-2 text-body text-ink2">
          Log in to follow your reports and see what the city has fixed.
        </p>

        <div className="mt-7 space-y-5">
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
          <Field
            label="Password"
            type={show ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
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
        </div>

        <div className="mt-auto pt-8">
          <Button type="submit" loading={busy}>
            Log in
          </Button>
          <p className="mt-5 text-center text-body text-ink2">
            New here?{' '}
            <Link to="/signup" className="font-semibold text-primary underline-offset-2 active:underline">
              Create an account
            </Link>
          </p>
        </div>
      </form>
    </Screen>
  )
}
