import { CheckCircle, ClipboardText, Monitor, Moon, PencilSimple, SignOut, Sun, WarningCircle } from '@phosphor-icons/react'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import {
  Button,
  ErrorState,
  Field,
  IconButton,
  LoadingGroup,
  SectionTitle,
  SegmentedControl,
  Skeleton,
  StatCard,
  Switch,
  TextLink,
} from '../../components/bits'
import { StatusNotifier } from '../../components/citizen/StatusNotifier'
import { PullToRefresh } from '../../components/PullToRefresh'
import { AppBar, Screen } from '../../components/shell'
import { useMyReports } from '../../lib/queries'
import { useAuth, useTheme, type ThemeMode } from '../../lib/store'
import { supabase } from '../../lib/supabase'
import { haptic } from '../../lib/ui'

const THEMES: { value: ThemeMode; label: string; icon: ReactNode }[] = [
  { value: 'system', label: 'System', icon: <Monitor size={16} aria-hidden /> },
  { value: 'light', label: 'Light', icon: <Sun size={16} aria-hidden /> },
  { value: 'dark', label: 'Dark', icon: <Moon size={16} aria-hidden /> },
]

export function Profile() {
  const navigate = useNavigate()
  const { user, fullName, avatarUrl, signOut, loadProfile } = useAuth()
  const { mode, setMode, textSize, setTextSize } = useTheme()
  const reports = useMyReports(user?.id)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(fullName)
  const [tried, setTried] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [leaving, setLeaving] = useState(false)

  const unique = new Map((reports.data ?? []).map((r) => [r.complaint_id, r.complaint]))
  const total = unique.size
  const fixed = [...unique.values()].filter((c) => c?.status === 'resolved').length
  const initials =
    fullName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || 'C'

  const nameError = draft.trim().length < 2 ? 'Please use at least two characters.' : undefined

  const saveName = async () => {
    setTried(true)
    const name = draft.trim()
    if (!user || nameError || saving) return
    setSaving(true)
    setSaveError(null)
    const { error } = await supabase.from('profiles').update({ full_name: name }).eq('id', user.id)
    if (error) {
      setSaving(false)
      setSaveError("Couldn't save your name. Check your connection and try again.")
      return
    }
    await supabase.auth.updateUser({ data: { full_name: name } })
    await loadProfile(user)
    setSaving(false)
    setEditing(false)
    setTried(false)
    haptic(10)
    toast.success('Name saved')
  }

  return (
    <Screen scroll={false}>
      <StatusNotifier />
      <AppBar title="Profile" large />

      <PullToRefresh onRefresh={() => reports.refetch()}>
        <div className="space-y-8 px-screen pb-8 pt-1">
          {/* who you are */}
          <section aria-label="Your account" className="card p-4">
            <div className="flex items-center gap-4">
              <span
                className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-primary-tint text-section text-primary"
                aria-hidden
              >
                {avatarUrl ? <img src={avatarUrl} alt="" className="size-full object-cover" /> : initials}
              </span>
              <div className="min-w-0 flex-1">
                <p className="break-words text-section text-ink">{fullName}</p>
                <p className="truncate text-small text-ink2">{user?.email}</p>
              </div>
              {!editing && (
                <IconButton
                  label="Change your name"
                  onClick={() => {
                    setDraft(fullName)
                    setSaveError(null)
                    setEditing(true)
                  }}
                >
                  <PencilSimple size={20} aria-hidden />
                </IconButton>
              )}
            </div>

            {editing && (
              <form
                className="mt-4 space-y-3 border-t border-line pt-4"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault()
                  void saveName()
                }}
              >
                <Field
                  label="Your name"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  autoComplete="name"
                  autoFocus
                  error={nameError}
                  showErrors={tried}
                />
                {saveError && (
                  <p role="alert" className="flex items-start gap-2 text-small text-danger">
                    <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
                    {saveError}
                  </p>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <Button variant="secondary" size="sm" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" loading={saving}>
                    Save
                  </Button>
                </div>
              </form>
            )}
          </section>

          {/* what you have done */}
          <section aria-labelledby="done-h">
            <SectionTitle
              id="done-h"
              right={total > 0 ? <TextLink to="/app/reports">See all</TextLink> : undefined}
            >
              Your reports
            </SectionTitle>
            {reports.isLoading ? (
              <LoadingGroup label="Loading your numbers" className="grid grid-cols-2 gap-3">
                <Skeleton className="h-24 rounded-card" />
                <Skeleton className="h-24 rounded-card" />
              </LoadingGroup>
            ) : reports.isError ? (
              <ErrorState
                compact
                title="Couldn't load your numbers"
                body="Check your connection and try again."
                onRetry={() => void reports.refetch()}
                retrying={reports.isFetching}
              />
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <StatCard
                  label="Reports sent"
                  value={total}
                  icon={<ClipboardText size={22} className="text-ink2" aria-hidden />}
                />
                <StatCard
                  label="Fixed so far"
                  value={fixed}
                  icon={<CheckCircle size={22} className="text-primary" aria-hidden />}
                />
              </div>
            )}
          </section>

          {/* appearance */}
          <section aria-labelledby="look-h">
            <SectionTitle id="look-h">Appearance</SectionTitle>
            <div className="card space-y-4 p-4">
              <div>
                <p className="mb-2 text-label text-ink" aria-hidden>
                  Theme
                </p>
                <SegmentedControl
                  label="Theme"
                  value={mode}
                  options={THEMES}
                  onChange={(v) => {
                    haptic(8)
                    setMode(v)
                  }}
                />
              </div>
              <div className="border-t border-line pt-3">
                <Switch
                  label="Larger text"
                  description="Makes everything 15% bigger"
                  checked={textSize === 'large'}
                  onChange={(on) => {
                    haptic(8)
                    setTextSize(on ? 'large' : 'normal')
                  }}
                />
              </div>
            </div>
          </section>

          <div>
            <Button
              variant="secondary"
              loading={leaving}
              icon={<SignOut size={20} aria-hidden />}
              onClick={async () => {
                haptic(10)
                setLeaving(true)
                await signOut()
                navigate('/login', { replace: true })
              }}
            >
              Log out
            </Button>
            <p className="mt-6 text-center text-small text-ink2">CivicLens · built for your city</p>
          </div>
        </div>
      </PullToRefresh>
    </Screen>
  )
}
