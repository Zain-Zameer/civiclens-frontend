import {
  Camera,
  CheckCircle,
  CircleNotch,
  ClipboardText,
  Envelope,
  Monitor,
  Moon,
  SignOut,
  Sun,
  TextAa,
  User,
  WarningCircle,
} from '@phosphor-icons/react'
import { useId, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { InlineError, ScreenHeader, SectionHeader } from '@/components/citizen/blocks'
import { PullToRefresh } from '@/components/PullToRefresh'
import { Screen } from '@/components/shell'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { AvatarError, uploadAvatar } from '@/lib/avatar'
import { useMyReports } from '@/lib/queries'
import { useAuth, useTheme, type ThemeMode } from '@/lib/store'
import { supabase } from '@/lib/supabase'
import { haptic } from '@/lib/ui'

/* Profile, redesign v2 (target.md §4, Reference B profile): a centred
   avatar, a "Personal info" card with label/value rows, report numbers,
   and settings rows with a pill theme toggle and a switch. */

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
  const [touched, setTouched] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [leaving, setLeaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const nameId = useId()
  const largeId = useId()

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
  const showNameError = !!nameError && (tried || touched)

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
    setTouched(false)
    haptic(10)
    toast.success('Name saved')
  }

  const changePhoto = async (file: File | undefined) => {
    if (!file || !user || uploading) return
    setUploading(true)
    setPhotoError(null)
    try {
      await uploadAvatar(user.id, file)
      await loadProfile(user)
      haptic(10)
      toast.success('Photo updated')
    } catch (e) {
      setPhotoError(e instanceof AvatarError ? e.message : "Couldn't upload your photo. Try again.")
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = '' // let the same file be picked again
    }
  }

  return (
    <Screen scroll={false} className="bg-background">
      <ScreenHeader title="Profile" docTitle="Profile" />

      <PullToRefresh onRefresh={() => reports.refetch()}>
        <div className="space-y-7 px-screen pb-8 pt-1">
          {/* who you are */}
          <div className="flex flex-col items-center text-center">
            <div className="relative">
              <Avatar className="size-24 border-4 border-card shadow-float" aria-hidden>
                {avatarUrl && <AvatarImage src={avatarUrl} alt="" className="object-cover" />}
                <AvatarFallback className="bg-card text-display text-foreground">{initials}</AvatarFallback>
              </Avatar>
              {uploading && (
                <span className="absolute inset-1 grid place-items-center rounded-full bg-foreground/45" aria-hidden>
                  <CircleNotch size={28} className="animate-spin text-card" />
                </span>
              )}
              {/* Reference B: a small square edit button on the avatar's corner */}
              <Button
                type="button"
                size="icon"
                aria-label={avatarUrl ? 'Change your photo' : 'Add a photo'}
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="absolute -bottom-1 -right-1 size-10 rounded-sm border-2 border-card shadow-float"
              >
                <Camera size={20} aria-hidden />
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                tabIndex={-1}
                aria-hidden
                onChange={(e) => void changePhoto(e.target.files?.[0])}
              />
            </div>
            <p className="mt-3 break-words text-heading text-foreground" aria-hidden>
              {fullName}
            </p>
            <p className="max-w-full truncate text-callout text-muted-foreground" aria-hidden>
              {user?.email}
            </p>
            <p role="status" className="sr-only">
              {uploading ? 'Uploading your photo…' : ''}
            </p>
            {photoError && (
              <p role="alert" className="mt-3 flex items-start gap-2 text-left text-callout text-destructive">
                <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
                {photoError}
              </p>
            )}
          </div>

          <section aria-labelledby="info-h">
            <Card className="p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 id="info-h" className="text-headline text-foreground">
                  Personal info
                </h2>
                {!editing && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="-mr-2 h-9 px-3"
                    aria-label="Edit your name"
                    onClick={() => {
                      setDraft(fullName)
                      setSaveError(null)
                      setTouched(false)
                      setEditing(true)
                    }}
                  >
                    Edit
                  </Button>
                )}
              </div>

              {editing ? (
                <form
                  className="mt-4 space-y-3"
                  noValidate
                  onSubmit={(e) => {
                    e.preventDefault()
                    void saveName()
                  }}
                >
                  <div>
                    <label htmlFor={nameId} className="mb-1.5 block text-callout font-medium text-foreground">
                      Your name
                    </label>
                    <Input
                      id={nameId}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onBlur={() => setTouched(true)}
                      autoComplete="name"
                      autoFocus
                      aria-invalid={showNameError || undefined}
                      aria-describedby={showNameError ? `${nameId}-err` : undefined}
                    />
                    {showNameError && (
                      <p id={`${nameId}-err`} role="alert" className="mt-1.5 text-callout text-destructive">
                        {nameError}
                      </p>
                    )}
                  </div>
                  {saveError && (
                    <p role="alert" className="flex items-start gap-2 text-callout text-destructive">
                      <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
                      {saveError}
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <Button type="button" variant="outline" onClick={() => setEditing(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={saving} aria-busy={saving}>
                      {saving && <CircleNotch size={18} className="animate-spin" aria-hidden />}
                      Save
                    </Button>
                  </div>
                </form>
              ) : (
                <dl className="mt-3 space-y-4">
                  <InfoRow icon={<User size={22} aria-hidden />} label="Name" value={fullName} />
                  <InfoRow icon={<Envelope size={22} aria-hidden />} label="E-mail" value={user?.email ?? ''} />
                </dl>
              )}
            </Card>
          </section>

          {/* what you have done */}
          <section aria-labelledby="done-h">
            <SectionHeader id="done-h" to={total > 0 ? '/app/reports' : undefined}>
              Your reports
            </SectionHeader>
            {reports.isLoading ? (
              <div className="grid grid-cols-2 gap-3" role="status" aria-label="Loading your numbers">
                <Skeleton className="h-[6.5rem] rounded-lg bg-card" />
                <Skeleton className="h-[6.5rem] rounded-lg bg-card" />
              </div>
            ) : reports.isError ? (
              <InlineError
                title="Couldn't load your numbers"
                onRetry={() => void reports.refetch()}
                retrying={reports.isFetching}
              />
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Stat label="Reports sent" value={total} icon={<ClipboardText size={20} aria-hidden />} />
                <Stat label="Fixed so far" value={fixed} icon={<CheckCircle size={20} aria-hidden />} />
              </div>
            )}
          </section>

          {/* appearance */}
          <section aria-labelledby="look-h">
            <SectionHeader id="look-h">Appearance</SectionHeader>
            <Card className="divide-y divide-border">
              <div className="p-5">
                <p className="mb-3 text-headline text-foreground" aria-hidden>
                  Theme
                </p>
                <ToggleGroup
                  type="single"
                  aria-label="Theme"
                  value={mode}
                  onValueChange={(v) => {
                    // a single-choice group must never end up empty
                    if (!v) return
                    haptic(8)
                    setMode(v as ThemeMode)
                  }}
                  className="grid grid-cols-3 gap-1 rounded-full bg-muted p-1"
                >
                  {THEMES.map((t) => (
                    <ToggleGroupItem key={t.value} value={t.value} className="w-full">
                      {t.icon}
                      {t.label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
              <div className="flex items-center gap-3 p-5">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-foreground" aria-hidden>
                  <TextAa size={20} />
                </span>
                <label htmlFor={largeId} className="min-w-0 flex-1 cursor-pointer">
                  <span className="block text-headline text-foreground">Larger text</span>
                  <span id={`${largeId}-d`} className="block text-callout text-muted-foreground">
                    Makes everything 15% bigger
                  </span>
                </label>
                <Switch
                  id={largeId}
                  aria-describedby={`${largeId}-d`}
                  checked={textSize === 'large'}
                  onCheckedChange={(on) => {
                    haptic(8)
                    setTextSize(on ? 'large' : 'normal')
                  }}
                />
              </div>
            </Card>
          </section>

          <div>
            <Button
              variant="outline"
              className="w-full"
              disabled={leaving}
              aria-busy={leaving}
              onClick={async () => {
                haptic(10)
                setLeaving(true)
                await signOut()
                navigate('/login', { replace: true })
              }}
            >
              {leaving ? (
                <CircleNotch size={20} className="animate-spin" aria-hidden />
              ) : (
                <SignOut size={20} aria-hidden />
              )}
              Log out
            </Button>
            <p className="mt-6 text-center text-callout text-muted-foreground">CivicLens · built for your city</p>
          </div>
        </div>
      </PullToRefresh>
    </Screen>
  )
}

/** One label/value line in "Personal info" (Reference B profile rows). */
function InfoRow({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 shrink-0 text-foreground">{icon}</span>
      <div className="min-w-0">
        <dt className="text-caption text-muted-foreground">{label}</dt>
        <dd className="break-words text-body text-foreground">{value}</dd>
      </div>
    </div>
  )
}

function Stat({ label, value, icon }: { label: string; value: number; icon: ReactNode }) {
  return (
    <Card className="flex flex-col p-4">
      <span className="grid size-10 place-items-center rounded-full bg-muted text-foreground" aria-hidden>
        {icon}
      </span>
      <span className="num mt-3 text-display text-foreground">{value}</span>
      <span className="text-callout text-muted-foreground">{label}</span>
    </Card>
  )
}
