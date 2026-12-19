import { ArrowRight, Camera, CaretRight, ClipboardText, MapTrifold, VideoCamera } from '@phosphor-icons/react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'

import {
  EmptyState,
  ErrorState,
  LoadingGroup,
  SectionTitle,
  Skeleton,
  SkeletonCard,
  TextLink,
} from '../../components/bits'
import { Inert } from '../../components/citizen/Inert'
import { StatusNotifier } from '../../components/citizen/StatusNotifier'
import { ComplaintCard } from '../../components/ComplaintCard'
import { ComplaintsMap } from '../../components/MapView'
import { PullToRefresh } from '../../components/PullToRefresh'
import { AppBar, Screen, Staggered } from '../../components/shell'
import { useComplaints, useMyReports, useRealtime } from '../../lib/queries'
import { useAuth } from '../../lib/store'
import { greeting, haptic } from '../../lib/ui'
import { useUpdates } from '../../lib/updates'
import { distanceM, prettyDistance, useMyLocation } from '../../lib/useLocation'

export function Home() {
  const { user, fullName } = useAuth()
  const { position } = useMyLocation()
  const complaints = useComplaints()
  const mine = useMyReports(user?.id)
  const unread = useUpdates((s) => s.unread)
  useRealtime(['complaints', 'status_events'])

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

  // a long or missing name never truncates: large titles wrap, and with no
  // name yet the greeting stands on its own
  const firstName = fullName.trim().split(/\s+/)[0]
  const title = firstName ? `${greeting()}, ${firstName}` : greeting()

  return (
    <Screen scroll={false}>
      <StatusNotifier />
      <AppBar title={title} docTitle="Home" large />

      <PullToRefresh
        onRefresh={async () => {
          await Promise.all([complaints.refetch(), mine.refetch()])
        }}
      >
        <div className="space-y-8 px-screen pb-8 pt-1">
          {/* the one job this app has, as one strong row; Live watch is the
              quiet second option. The raised tab-bar button does the same. */}
          <div className="space-y-3">
            <Link
              to="/app/report"
              onClick={() => haptic(10)}
              className="flex min-h-control items-center gap-4 rounded-card bg-primary p-4 text-on-primary shadow-card press focus-ring hover:bg-primary-hover"
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-on-primary text-primary" aria-hidden>
                <Camera size={24} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold">Report a problem</span>
                <span className="block text-small opacity-90">One photo. We work out the rest.</span>
              </span>
              <ArrowRight size={20} className="shrink-0" aria-hidden />
            </Link>

            <Link
              to="/app/watch"
              onClick={() => haptic(8)}
              className="card flex min-h-tap items-center gap-3 px-4 py-3 press focus-ring hover:bg-fill"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-fill text-ink2" aria-hidden>
                <VideoCamera size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-label text-ink">Watch a spot</span>
                <span className="block truncate text-tiny text-ink2">Leave the camera on a crack to track it</span>
              </span>
              <CaretRight size={18} className="shrink-0 text-ink2" aria-hidden />
            </Link>
          </div>

          {/* your reports */}
          <section aria-labelledby="yours-h">
            <SectionTitle
              id="yours-h"
              right={myCases.length > 0 ? <TextLink to="/app/reports">See all</TextLink> : undefined}
            >
              Your reports
            </SectionTitle>

            {mine.isLoading ? (
              <LoadingGroup label="Loading your reports" className="space-y-3">
                <SkeletonCard />
                <SkeletonCard />
              </LoadingGroup>
            ) : mine.isError ? (
              <ErrorState
                compact
                title="Couldn't load your reports"
                body="Check your connection and try again."
                onRetry={() => void mine.refetch()}
                retrying={mine.isFetching}
              />
            ) : myCases.length === 0 ? (
              <EmptyState
                as="h3"
                className="card"
                icon={<ClipboardText size={28} aria-hidden />}
                title="Nothing reported yet"
                body="Your first report shows up here with a reference number you can quote."
              />
            ) : (
              <Staggered className="space-y-3">
                {myCases.map((r) => (
                  <ComplaintCard
                    key={r.id}
                    complaint={r.complaint!}
                    to={`/app/complaint/${r.complaint_id}`}
                    updated={!!unread[r.complaint_id]}
                  />
                ))}
              </Staggered>
            )}
          </section>

          {/* near you */}
          <section aria-labelledby="near-h">
            <SectionTitle id="near-h">Near you</SectionTitle>

            {complaints.isLoading ? (
              <LoadingGroup label="Loading the map" className="card overflow-hidden">
                <div className="shimmer-sweep relative h-40 overflow-hidden bg-fill" aria-hidden />
                <div className="flex items-center gap-3 p-4">
                  <Skeleton className="size-10 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-3.5 w-2/3" />
                  </div>
                </div>
              </LoadingGroup>
            ) : complaints.isError ? (
              <ErrorState
                compact
                title="Couldn't load the city map"
                body="Check your connection and try again."
                onRetry={() => void complaints.refetch()}
                retrying={complaints.isFetching}
              />
            ) : (
              <Link
                to="/app/nearby"
                className="card block overflow-hidden press focus-ring hover:bg-fill"
              >
                <Inert className="pointer-events-none h-40">
                  <ComplaintsMap
                    complaints={open}
                    center={[position.lat, position.lng]}
                    zoom={14}
                    onSelect={() => undefined}
                    className="size-full"
                  />
                </Inert>
                <span className="flex items-center gap-3 border-t border-line px-4 py-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-tint text-primary" aria-hidden>
                    <MapTrifold size={22} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-body font-semibold text-ink">
                      {open.length === 0 ? (
                        'No open problems right now'
                      ) : (
                        <>
                          <span className="num">{open.length}</span> {open.length === 1 ? 'problem' : 'problems'} still
                          open
                        </>
                      )}
                    </span>
                    <span className="block text-small text-ink2">
                      {closest !== null ? `Closest is ${prettyDistance(closest)}` : 'Open the map to look around'}
                    </span>
                  </span>
                  <CaretRight size={18} className="shrink-0 text-ink2" aria-hidden />
                </span>
              </Link>
            )}
          </section>
        </div>
      </PullToRefresh>
    </Screen>
  )
}
