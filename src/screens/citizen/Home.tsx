import { ArrowRight, Camera, CheckCircle, MapTrifold, VideoCamera } from '@phosphor-icons/react'
import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'

import { Button, EmptyState, SectionTitle, SkeletonCard, TextLink } from '../../components/bits'
import { ComplaintCard } from '../../components/ComplaintCard'
import { ComplaintsMap } from '../../components/MapView'
import { PullToRefresh } from '../../components/PullToRefresh'
import { AppBar, Staggered } from '../../components/shell'
import { useComplaints, useMyReports, useRealtime } from '../../lib/queries'
import { useAuth } from '../../lib/store'
import { distanceM, prettyDistance, useMyLocation } from '../../lib/useLocation'
import { greeting, haptic } from '../../lib/ui'

export function Home() {
  const navigate = useNavigate()
  const { user, fullName } = useAuth()
  const { position } = useMyLocation()
  const complaints = useComplaints()
  const mine = useMyReports(user?.id)
  useRealtime(['complaints', 'status_events'])

  const all = complaints.data ?? []
  const open = all.filter((c) => c.status !== 'resolved' && c.status !== 'rejected')

  const myCases = useMemo(() => {
    const seen = new Set<string>()
    return (mine.data ?? [])
      .filter((r) => r.complaint && !seen.has(r.complaint_id) && seen.add(r.complaint_id))
      .slice(0, 3)
  }, [mine.data])

  const nearYou = useMemo(
    () =>
      [...open]
        .map((c) => ({ c, d: distanceM(position, { lat: c.lat, lng: c.lng }) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, 6),
    [open, position.lat, position.lng], // eslint-disable-line react-hooks/exhaustive-deps
  )

  const firstName = fullName.split(' ')[0]

  return (
    <>
      <AppBar title={`${greeting()}, ${firstName}`} large />

      <PullToRefresh
        onRefresh={async () => {
          await Promise.all([complaints.refetch(), mine.refetch()])
        }}
      >
        <div className="px-screen pb-8">
          {/* the one job this screen has */}
          <section className="card p-5">
            <h2 className="text-section text-ink">Report a problem</h2>
            <p className="mt-1.5 text-body text-ink2">
              Take one photo. We work out what it is, how serious it is, and who should fix it.
            </p>
            <Button
              className="mt-4"
              onClick={() => {
                haptic(10)
                navigate('/app/report')
              }}
            >
              <Camera size={22} weight="fill" aria-hidden /> Take a photo
            </Button>
          </section>

          {/* the new live watch: a camera left pointing at one spot over time */}
          <section className="card mt-4 p-5">
            <h2 className="text-section text-ink">Watch a spot</h2>
            <p className="mt-1.5 text-body text-ink2">
              Point the camera at a crack or a pothole and CivicLens keeps checking it, estimates
              how long it has left, and reminds the city until it is fixed.
            </p>
            <Button
              variant="secondary"
              className="mt-4"
              onClick={() => {
                haptic(10)
                navigate('/app/watch')
              }}
            >
              <VideoCamera size={22} weight="fill" aria-hidden /> Open live watch
            </Button>
          </section>

          {/* your reports */}
          <section className="mt-8">
            <SectionTitle
              right={
                myCases.length > 0 ? (
                  <TextLink onClick={() => navigate('/app/reports')}>See all</TextLink>
                ) : undefined
              }
            >
              Your reports
            </SectionTitle>

            {mine.isLoading ? (
              <div className="space-y-3">
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : myCases.length === 0 ? (
              <div className="card">
                <EmptyState
                  icon={<CheckCircle size={30} aria-hidden />}
                  title="Nothing reported yet"
                  body="When you send your first report it will show up here, with a reference number you can quote."
                />
              </div>
            ) : (
              <Staggered className="space-y-3">
                {myCases.map((r) => (
                  <ComplaintCard
                    key={r.id}
                    complaint={r.complaint!}
                    to={`/app/complaint/${r.complaint_id}`}
                  />
                ))}
              </Staggered>
            )}
          </section>

          {/* near you */}
          <section className="mt-8">
            <SectionTitle right={<TextLink onClick={() => navigate('/app/nearby')}>Open map</TextLink>}>
              Near you
            </SectionTitle>

            <button
              onClick={() => navigate('/app/nearby')}
              className="block w-full overflow-hidden rounded-card border border-line text-left press focus-ring"
              aria-label="Open the map of nearby reports"
            >
              <div className="h-[168px]">
                <ComplaintsMap
                  complaints={open}
                  center={[position.lat, position.lng]}
                  zoom={14}
                  onSelect={() => navigate('/app/nearby')}
                  className="pointer-events-none h-full w-full"
                />
              </div>
              <div className="flex items-center gap-3 bg-surface px-4 py-3.5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-tint text-primary">
                  <MapTrifold size={22} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-body font-semibold text-ink">
                    <span className="num">{open.length}</span>{' '}
                    {open.length === 1 ? 'problem' : 'problems'} still open
                  </span>
                  <span className="block text-small text-ink2">
                    {nearYou[0]
                      ? `Closest one is ${prettyDistance(nearYou[0].d)}`
                      : 'Nothing reported around you yet'}
                  </span>
                </span>
                <ArrowRight size={20} className="shrink-0 text-ink2" aria-hidden />
              </div>
            </button>

            {complaints.isError && (
              <p className="mt-3 rounded-input border border-line bg-surface p-4 text-small text-ink2">
                We could not load the city feed. Check your connection and pull down to try again.
              </p>
            )}
          </section>
        </div>
      </PullToRefresh>
    </>
  )
}
