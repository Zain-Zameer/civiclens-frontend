import { Camera, CaretRight, ClipboardText, MapTrifold, User, VideoCamera } from '@phosphor-icons/react'
import { useMemo, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { CategoryIcon } from '@/components/bits'
import { Inert } from '@/components/citizen/Inert'
import { ReportRow } from '@/components/citizen/ReportRow'
import { ComplaintsMap } from '@/components/MapView'
import { PullToRefresh } from '@/components/PullToRefresh'
import { Screen, Staggered, useDocumentTitle } from '@/components/shell'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useComplaints, useMyReports, useRealtime } from '@/lib/queries'
import { useAuth } from '@/lib/store'
import type { Complaint } from '@/lib/types'
import { CATEGORY, STATUS_META, TIMELINE, greeting, haptic, reference, timeAgo } from '@/lib/ui'
import { useUpdates } from '@/lib/updates'
import { distanceM, prettyDistance, useMyLocation } from '@/lib/useLocation'

/* Citizen Home, redesign v2. Layout follows target.md §6:
   greeting header, yellow status hero, two actions, your reports, near you. */

export function Home() {
  const { user, fullName, avatarUrl } = useAuth()
  const { position } = useMyLocation()
  const complaints = useComplaints()
  const mine = useMyReports(user?.id)
  const unread = useUpdates((s) => s.unread)
  useRealtime(['complaints', 'status_events'])
  useDocumentTitle('Home')

  const open = useMemo(
    () => (complaints.data ?? []).filter((c) => c.status !== 'resolved' && c.status !== 'rejected'),
    [complaints.data],
  )

  const myCases = useMemo(() => {
    const seen = new Set<string>()
    return (mine.data ?? [])
      .filter((r) => r.complaint && !seen.has(r.complaint_id) && seen.add(r.complaint_id))
      .slice(0, 3)
  }, [mine.data])

  const closest = useMemo(() => {
    let best: number | null = null
    for (const c of open) {
      const d = distanceM(position, { lat: c.lat, lng: c.lng })
      if (best === null || d < best) best = d
    }
    return best
  }, [open, position.lat, position.lng]) // eslint-disable-line react-hooks/exhaustive-deps

  // a long or missing name never truncates: the title wraps, and with no
  // name yet the greeting stands on its own
  const firstName = fullName.trim().split(/\s+/)[0]
  const title = firstName ? `${greeting()}, ${firstName}` : greeting()
  const initials =
    fullName
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join('') || (user?.email?.[0]?.toUpperCase() ?? '')

  const latest = myCases[0]?.complaint ?? null

  return (
    <Screen scroll={false} className="bg-background">
      <header className="z-sticky flex items-center gap-3 bg-background px-screen pb-3 pt-[max(env(safe-area-inset-top),1.25rem)]">
        <div className="min-w-0 flex-1">
          <h1 className="text-title text-foreground outline-none">{title}</h1>
          <p className="text-callout text-muted-foreground">Welcome to CivicLens</p>
        </div>
        <Link
          to="/app/profile"
          aria-label="Your profile"
          onClick={() => haptic(8)}
          className="shrink-0 rounded-full press focus-ring"
        >
          <Avatar className="size-11 border-2 border-card shadow-float">
            {avatarUrl && <AvatarImage src={avatarUrl} alt="" className="object-cover" />}
            <AvatarFallback className="bg-card text-headline text-foreground">
              {initials || <User size={20} aria-hidden />}
            </AvatarFallback>
          </Avatar>
        </Link>
      </header>

      <PullToRefresh
        onRefresh={async () => {
          await Promise.all([complaints.refetch(), mine.refetch()])
        }}
      >
        <div className="space-y-7 px-screen pb-8 pt-2">
          {/* status hero + the two things a citizen comes here to do */}
          <div className="space-y-3">
            {mine.isLoading ? (
              <div className="h-[11.5rem] animate-pulse rounded-lg bg-card" role="status" aria-label="Loading your latest report" />
            ) : latest ? (
              <StatusHero complaint={latest} updated={!!unread[latest.id]} />
            ) : (
              <WelcomeHero />
            )}

            <div className="grid grid-cols-2 gap-3">
              <ActionTile
                to="/app/report"
                tone="ink"
                icon={<Camera size={22} aria-hidden />}
                title="Report a problem"
                body="One photo. We work out the rest."
              />
              <ActionTile
                to="/app/watch"
                tone="card"
                icon={<VideoCamera size={22} aria-hidden />}
                title="Watch a spot"
                body="Leave the camera on a crack to track it"
              />
            </div>
          </div>

          {/* your reports: hidden while there are none, the hero says so */}
          {(mine.isLoading || mine.isError || myCases.length > 0) && (
            <section aria-labelledby="yours-h">
              <SectionHeader id="yours-h" to={myCases.length > 0 ? '/app/reports' : undefined}>
                Your reports
              </SectionHeader>

              {mine.isLoading ? (
                <Card className="divide-y divide-border" role="status" aria-label="Loading your reports">
                  {[0, 1].map((i) => (
                    <div key={i} className="flex items-center gap-3 px-4 py-3.5">
                      <Skeleton className="size-12 shrink-0 rounded-sm" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-2/3" />
                        <Skeleton className="h-3.5 w-1/2" />
                      </div>
                      <Skeleton className="h-7 w-16 rounded-full" />
                    </div>
                  ))}
                </Card>
              ) : mine.isError ? (
                <InlineError
                  title="Couldn't load your reports"
                  onRetry={() => void mine.refetch()}
                  retrying={mine.isFetching}
                />
              ) : (
                <Card className="p-1">
                  <Staggered className="divide-y divide-border">
                    {myCases.map((r) => (
                      <ReportRow
                        key={r.id}
                        complaint={r.complaint!}
                        to={`/app/complaint/${r.complaint_id}`}
                        updated={!!unread[r.complaint_id]}
                      />
                    ))}
                  </Staggered>
                </Card>
              )}
            </section>
          )}

          {/* near you */}
          <section aria-labelledby="near-h">
            <SectionHeader id="near-h">Near you</SectionHeader>

            {complaints.isLoading ? (
              <Card className="overflow-hidden" role="status" aria-label="Loading the map">
                <Skeleton className="h-40 rounded-none" />
                <div className="flex items-center gap-3 p-4">
                  <Skeleton className="size-11 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-3.5 w-2/3" />
                  </div>
                </div>
              </Card>
            ) : complaints.isError ? (
              <InlineError
                title="Couldn't load the city map"
                onRetry={() => void complaints.refetch()}
                retrying={complaints.isFetching}
              />
            ) : (
              <Link
                to="/app/nearby"
                onClick={() => haptic(8)}
                className="block overflow-hidden rounded-lg bg-card press focus-ring"
              >
                <Inert className="pointer-events-none h-40 p-1.5 pb-0">
                  <div className="map-quiet size-full overflow-hidden rounded-md">
                    <ComplaintsMap
                      complaints={open}
                      center={[position.lat, position.lng]}
                      zoom={14}
                      onSelect={() => undefined}
                      className="size-full"
                    />
                  </div>
                </Inert>
                <span className="flex items-center gap-3 px-4 py-3.5">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-muted text-foreground" aria-hidden>
                    <MapTrifold size={22} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-headline text-foreground">
                      {open.length === 0 ? (
                        'No open problems right now'
                      ) : (
                        <>
                          <span className="num">{open.length}</span> {open.length === 1 ? 'problem' : 'problems'} still
                          open
                        </>
                      )}
                    </span>
                    <span className="block text-callout text-muted-foreground">
                      {closest !== null ? `Closest is ${prettyDistance(closest)}` : 'Open the map to look around'}
                    </span>
                  </span>
                  <CaretRight size={18} className="shrink-0 text-muted-foreground" aria-hidden />
                </span>
              </Link>
            )}
          </section>
        </div>
      </PullToRefresh>
    </Screen>
  )
}

/* ------------------------------------------------------------- pieces */

/**
 * The yellow hero (target.md §5, Reference C "Nearest delivery"): the latest
 * report's reference, what it is, where it has got to, and a five-step track.
 * Yellow is status only; severity never appears on it.
 */
function StatusHero({ complaint, updated }: { complaint: Complaint; updated: boolean }) {
  const meta = STATUS_META[complaint.status]
  const step = TIMELINE.indexOf(complaint.status) // -1 when closed without work
  const closed = complaint.status === 'rejected'

  return (
    <Link
      to={`/app/complaint/${complaint.id}`}
      onClick={() => haptic(8)}
      aria-label={`Your latest report, ${reference(complaint.id)}, ${CATEGORY[complaint.category].label}. ${meta.label}: ${meta.blurb}. Updated ${timeAgo(complaint.updated_at)}${updated ? ', new update' : ''}`}
      className="relative flex min-h-[11.5rem] flex-col overflow-hidden rounded-lg bg-accent p-5 text-accent-foreground press focus-ring"
    >
      {/* the photo, pinned to the corner like the reference's parcel */}
      <span
        className="absolute -bottom-5 -right-4 size-32 rotate-[-6deg] overflow-hidden rounded-md border-4 border-card bg-card shadow-float"
        aria-hidden
      >
        {complaint.cover_image_url ? (
          <img src={complaint.cover_image_url} alt="" className="size-full object-cover" />
        ) : (
          <span className="grid size-full place-items-center bg-muted text-foreground">
            <CategoryIcon category={complaint.category} size={44} />
          </span>
        )}
      </span>

      <span className="relative flex items-center gap-2 pr-24 text-callout text-accent-foreground/75" aria-hidden>
        Your latest report
        {updated && (
          <span className="inline-flex items-center gap-1 rounded-full bg-accent-foreground px-2 py-0.5 text-micro text-accent">
            New update
          </span>
        )}
      </span>
      <span className="num relative mt-1 text-heading font-bold tracking-tight" aria-hidden>
        {reference(complaint.id)}
      </span>
      <span className="relative pr-28 text-callout" aria-hidden>
        {CATEGORY[complaint.category].label}
      </span>

      <span className="relative mt-auto pr-32 pt-6" aria-hidden>
        <span className="block text-headline">{meta.label}</span>
        <span className="block text-callout text-accent-foreground/75">
          {timeAgo(complaint.updated_at || complaint.created_at)}
        </span>
        {!closed && (
          <span className="mt-2.5 flex gap-1">
            {TIMELINE.map((s, i) => (
              <span
                key={s}
                className={i <= step ? 'h-1 flex-1 rounded-full bg-accent-foreground' : 'h-1 flex-1 rounded-full bg-accent-foreground/20'}
              />
            ))}
          </span>
        )}
      </span>
    </Link>
  )
}

/** No reports yet: the hero becomes a welcome, in the same yellow. */
function WelcomeHero() {
  return (
    <div className="relative flex min-h-[11.5rem] flex-col justify-end overflow-hidden rounded-lg bg-accent p-5 text-accent-foreground">
      <ClipboardText
        size={132}
        weight="thin"
        className="absolute -right-5 -top-4 rotate-[8deg] text-accent-foreground/15"
        aria-hidden
      />
      <h2 className="relative text-heading">Nothing reported yet</h2>
      <p className="relative mt-1 max-w-[17rem] text-callout text-accent-foreground/75">
        Your first report shows up here with a reference number you can quote.
      </p>
    </div>
  )
}

function ActionTile({
  to,
  tone,
  icon,
  title,
  body,
}: {
  to: string
  tone: 'ink' | 'card'
  icon: ReactNode
  title: string
  body: string
}) {
  const ink = tone === 'ink'
  return (
    <Link
      to={to}
      onClick={() => haptic(10)}
      className={
        ink
          ? 'flex min-h-[8.5rem] flex-col rounded-lg bg-primary p-4 text-primary-foreground press focus-ring hover:bg-primary-hover'
          : 'flex min-h-[8.5rem] flex-col rounded-lg bg-card p-4 text-foreground press focus-ring hover:bg-card/80'
      }
    >
      <span
        className={
          ink
            ? 'grid size-10 place-items-center rounded-full bg-primary-foreground text-primary'
            : 'grid size-10 place-items-center rounded-full bg-muted text-foreground'
        }
        aria-hidden
      >
        {icon}
      </span>
      <span className="mt-auto block pt-4 text-headline">{title}</span>
      <span className={ink ? 'block text-caption text-primary-foreground/75' : 'block text-caption text-muted-foreground'}>
        {body}
      </span>
    </Link>
  )
}

function SectionHeader({ id, to, children }: { id: string; to?: string; children: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 id={id} className="text-heading text-foreground">
        {children}
      </h2>
      {to && (
        <Button asChild variant="outline" size="sm" className="h-8 gap-1 px-3 font-medium">
          <Link to={to} onClick={() => haptic(8)}>
            See all
            <CaretRight size={14} weight="bold" aria-hidden />
          </Link>
        </Button>
      )}
    </div>
  )
}

function InlineError({ title, onRetry, retrying }: { title: string; onRetry: () => void; retrying: boolean }) {
  return (
    <Card className="flex items-center gap-3 p-4" role="alert">
      <div className="min-w-0 flex-1">
        <p className="text-headline text-foreground">{title}</p>
        <p className="text-callout text-muted-foreground">Check your connection and try again.</p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry} disabled={retrying}>
        {retrying ? 'Trying…' : 'Try again'}
      </Button>
    </Card>
  )
}

