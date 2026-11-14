import { Check, PencilSimple, SignOut, TextAa } from '@phosphor-icons/react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { Button, Field, SectionTitle, Skeleton, TextLink } from '../../components/bits'
import { PullToRefresh } from '../../components/PullToRefresh'
import { AppBar } from '../../components/shell'
import { useMyReports } from '../../lib/queries'
import { useAuth, useTheme, type ThemeMode } from '../../lib/store'
import { supabase } from '../../lib/supabase'
import { cn, haptic } from '../../lib/ui'

export function Profile() {
  const navigate = useNavigate()
  const { user, fullName, avatarUrl, signOut, loadProfile } = useAuth()
  const { mode, setMode, textSize, setTextSize } = useTheme()
  const reports = useMyReports(user?.id)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(fullName)
  const [saving, setSaving] = useState(false)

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

  const saveName = async () => {
    const name = draft.trim()
    if (!user || name.length < 2) {
      toast.error('Please use at least two characters.')
      return
    }
    setSaving(true)
    const { error } = await supabase.from('profiles').update({ full_name: name }).eq('id', user.id)
    setSaving(false)
    if (error) {
      toast.error('We could not save your name right now.')
      return
    }
    await supabase.auth.updateUser({ data: { full_name: name } })
    await loadProfile(user)
    setEditing(false)
    haptic(10)
    toast.success('Name saved')
  }

  return (
    <>
      <AppBar title="Profile" large />

      <PullToRefresh onRefresh={() => reports.refetch()}>
        <div className="px-screen pb-8">
          {/* who you are */}
          <section className="card p-5">
            <div className="flex items-center gap-4">
              <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full bg-primary-tint text-[1.25rem] font-semibold text-primary">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  initials
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-section text-ink">{fullName}</p>
                <p className="truncate text-small text-ink2">{user?.email}</p>
              </div>
              {!editing && (
                <button
                  onClick={() => {
                    setDraft(fullName)
                    setEditing(true)
                  }}
                  aria-label="Change your name"
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink2 press focus-ring hover:bg-fill"
                >
                  <PencilSimple size={20} aria-hidden />
                </button>
              )}
            </div>

            {editing && (
              <div className="mt-4">
                <Field
                  label="Your name"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  autoFocus
                />
                <div className="mt-1 flex gap-3">
                  <Button loading={saving} onClick={saveName}>
                    <Check size={20} weight="bold" aria-hidden /> Save
                  </Button>
                  <Button variant="secondary" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </section>

          {/* what you have done */}
          <section className="mt-8">
            <SectionTitle>What you have reported</SectionTitle>
            {reports.isLoading ? (
              <Skeleton className="h-24 w-full rounded-card" />
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div className="card p-4">
                  <p className="num text-stat text-ink">{total}</p>
                  <p className="mt-1 text-small text-ink2">Problems reported</p>
                </div>
                <div className="card p-4">
                  <p className="num text-stat text-primary">{fixed}</p>
                  <p className="mt-1 text-small text-ink2">Fixed so far</p>
                </div>
              </div>
            )}
            {total > 0 && (
              <p className="mt-3 text-small text-ink2">
                <TextLink onClick={() => navigate('/app/reports')}>See all your reports</TextLink>
              </p>
            )}
          </section>

          {/* appearance */}
          <section className="mt-8">
            <SectionTitle>Appearance</SectionTitle>
            <div className="card p-4">
              <p className="text-label text-ink">Theme</p>
              <div
                role="radiogroup"
                aria-label="Theme"
                className="mt-2.5 grid grid-cols-3 gap-2 rounded-input bg-fill p-1"
              >
                {(
                  [
                    ['system', 'System'],
                    ['light', 'Light'],
                    ['dark', 'Dark'],
                  ] as [ThemeMode, string][]
                ).map(([value, label]) => (
                  <button
                    key={value}
                    role="radio"
                    aria-checked={mode === value}
                    onClick={() => {
                      haptic(8)
                      setMode(value)
                    }}
                    className={cn(
                      'min-h-[44px] rounded-[9px] text-small font-semibold press focus-ring',
                      mode === value ? 'bg-surface text-ink shadow-card dark:bg-line2' : 'text-ink2',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="mt-5 flex items-center gap-3 border-t border-line pt-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-fill text-ink2">
                  <TextAa size={20} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-body font-semibold text-ink">Larger text</span>
                  <span className="block text-small text-ink2">Makes everything 15% bigger</span>
                </span>
                <button
                  role="switch"
                  aria-checked={textSize === 'large'}
                  aria-label="Larger text"
                  onClick={() => {
                    haptic(8)
                    setTextSize(textSize === 'large' ? 'normal' : 'large')
                  }}
                  className={cn(
                    'relative h-8 w-[52px] shrink-0 rounded-full border transition-colors duration-200 press focus-ring',
                    textSize === 'large' ? 'border-primary bg-primary' : 'border-line2 bg-fill',
                  )}
                >
                  <span
                    className={cn(
                      'absolute top-1/2 h-6 w-6 -translate-y-1/2 rounded-full bg-white shadow-card transition-all duration-200 ease-out',
                      textSize === 'large' ? 'left-[23px]' : 'left-[3px]',
                    )}
                  />
                </button>
              </div>
            </div>
          </section>

          <Button
            className="mt-8"
            variant="secondary"
            onClick={async () => {
              haptic(10)
              await signOut()
              navigate('/login', { replace: true })
            }}
          >
            <SignOut size={20} aria-hidden /> Log out
          </Button>

          <p className="mt-6 text-center text-small text-ink2">CivicLens · built for your city</p>
        </div>
      </PullToRefresh>
    </>
  )
}
