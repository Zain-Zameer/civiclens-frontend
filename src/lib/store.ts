import type { Session, User } from '@supabase/supabase-js'
import { create } from 'zustand'

import { supabase } from './supabase'
import type { Role } from './types'

/* ------------------------------------------------- appearance + text size */

export type ThemeMode = 'system' | 'light' | 'dark'
type Resolved = 'light' | 'dark'
export type TextSize = 'normal' | 'large'

const MODE_KEY = 'civiclens.themeMode'
const TEXT_KEY = 'civiclens.textSize'

const systemPrefersDark = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches === true

function resolve(mode: ThemeMode): Resolved {
  if (mode === 'system') return systemPrefersDark() ? 'dark' : 'light'
  return mode
}

function applyTheme(mode: ThemeMode) {
  const resolved = resolve(mode)
  document.documentElement.classList.toggle('dark', resolved === 'dark')
  // the browser bar matches the page: read the --bg token instead of repeating it
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()
  if (bg) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', `rgb(${bg})`)
  return resolved
}

function applyTextSize(size: TextSize) {
  document.documentElement.dataset.textSize = size === 'large' ? 'large' : 'normal'
}

interface ThemeState {
  mode: ThemeMode
  theme: Resolved
  textSize: TextSize
  setMode: (m: ThemeMode) => void
  setTextSize: (s: TextSize) => void
}

export const useTheme = create<ThemeState>((set) => ({
  mode: 'light',
  theme: 'light',
  textSize: 'normal',
  setMode: (mode) => {
    localStorage.setItem(MODE_KEY, mode)
    set({ mode, theme: applyTheme(mode) })
  },
  setTextSize: (textSize) => {
    localStorage.setItem(TEXT_KEY, textSize)
    applyTextSize(textSize)
    set({ textSize })
  },
}))

export function bootstrapTheme() {
  // Light is the default and the hero; dark is a choice people make in Profile.
  const stored = localStorage.getItem(MODE_KEY) as ThemeMode | null
  const mode: ThemeMode = stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'light'
  const textSize = (localStorage.getItem(TEXT_KEY) as TextSize | null) === 'large' ? 'large' : 'normal'

  applyTextSize(textSize)
  useTheme.setState({ mode, theme: applyTheme(mode), textSize })

  // follow the OS while the person is on "System"
  window
    .matchMedia?.('(prefers-color-scheme: dark)')
    .addEventListener?.('change', () => {
      if (useTheme.getState().mode === 'system') {
        useTheme.setState({ theme: applyTheme('system') })
      }
    })
}

/* ------------------------------------------------------------------- auth */

const PENDING_KEY = 'civiclens.pendingEmail'
const ONBOARDED_KEY = 'civiclens.onboarded'

interface AuthState {
  ready: boolean
  session: Session | null
  user: User | null
  role: Role | null
  fullName: string
  avatarUrl: string | null
  pendingEmail: string | null
  onboarded: boolean
  setPendingEmail: (email: string | null) => void
  markOnboarded: () => void
  loadProfile: (user: User) => Promise<void>
  signOut: () => Promise<void>
}

export const useAuth = create<AuthState>((set, get) => ({
  ready: false,
  session: null,
  user: null,
  role: null,
  fullName: '',
  avatarUrl: null,
  pendingEmail: localStorage.getItem(PENDING_KEY),
  onboarded: localStorage.getItem(ONBOARDED_KEY) === '1',

  setPendingEmail: (email) => {
    if (email) localStorage.setItem(PENDING_KEY, email)
    else localStorage.removeItem(PENDING_KEY)
    set({ pendingEmail: email })
  },

  markOnboarded: () => {
    localStorage.setItem(ONBOARDED_KEY, '1')
    set({ onboarded: true })
  },

  loadProfile: async (user: User) => {
    const metaRole = (user.app_metadata as { role?: string } | undefined)?.role
    let role: Role = metaRole === 'official' ? 'official' : 'citizen'
    let fullName = ((user.user_metadata as { full_name?: string } | undefined)?.full_name ?? '').trim()
    let avatarUrl: string | null = null

    const { data } = await supabase
      .from('profiles')
      .select('role, full_name, avatar_url')
      .eq('id', user.id)
      .maybeSingle()

    if (data) {
      if (data.role === 'official') role = 'official'
      if (data.full_name) fullName = data.full_name
      avatarUrl = data.avatar_url ?? null
    }
    if (!fullName) fullName = user.email?.split('@')[0] ?? 'Resident'
    set({ role, fullName, avatarUrl })
  },

  signOut: async () => {
    await supabase.auth.signOut()
    set({ session: null, user: null, role: null, fullName: '', avatarUrl: null })
  },
}))

export function bootstrapAuth() {
  const apply = async (session: Session | null) => {
    useAuth.setState({ session, user: session?.user ?? null })
    if (session?.user) await useAuth.getState().loadProfile(session.user)
    else useAuth.setState({ role: null, fullName: '', avatarUrl: null })
    useAuth.setState({ ready: true })
  }

  supabase.auth.getSession().then(({ data }) => void apply(data.session))
  supabase.auth.onAuthStateChange((_event, session) => {
    void apply(session)
  })
}
