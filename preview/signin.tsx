// Dev-only: the real welcome / log in / sign up / code screens with every
// Supabase auth request answered locally (nothing leaves this page).
// ?screen=onboarding|login|signup|verify
import React from 'react'
import ReactDOM from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

import '../src/index.css'
import { PhoneFrame } from '../src/components/shell'
import { useAuth } from '../src/lib/store'
import { Login } from '../src/screens/Login'
import { Onboarding } from '../src/screens/Onboarding'
import { Signup } from '../src/screens/Signup'
import { VerifyOtp } from '../src/screens/VerifyOtp'

const q = new URLSearchParams(location.search)
const screen = q.get('screen') ?? 'onboarding'

const realFetch = window.fetch.bind(window)
window.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  if (url.includes('/auth/v1/')) {
    await new Promise((r) => setTimeout(r, 500))
    return new Response(JSON.stringify({ error: 'invalid_grant', error_description: 'Invalid login credentials', msg: 'Invalid login credentials', code: 400 }), { status: 400, headers: { 'Content-Type': 'application/json' } })
  }
  return realFetch(input, init)
}

useAuth.setState({ ready: true, session: null, user: null, role: null, pendingEmail: screen === 'verify' ? 'sana.malik@gmail.com' : null })

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MemoryRouter initialEntries={[`/${screen}`]}>
      <PhoneFrame>
        <Routes>
          <Route path="/onboarding" element={<Onboarding />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/verify" element={<VerifyOtp />} />
          <Route path="*" element={<p className="p-6">Left the screen</p>} />
        </Routes>
      </PhoneFrame>
    </MemoryRouter>
  </React.StrictMode>,
)
