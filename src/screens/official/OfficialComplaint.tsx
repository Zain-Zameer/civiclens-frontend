import { Buildings, Clock, MagnifyingGlass, MapPin, Users, WarningCircle } from '@phosphor-icons/react'
import { useState, type ReactNode } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'

import { BeforeAfter } from '../../components/BeforeAfter'
import {
  ActionBar,
  Button,
  ErrorState,
  LinkButton,
  LoadingGroup,
  SectionTitle,
  SeverityMeter,
  Skeleton,
  StatusTag,
  TextLink,
} from '../../components/bits'
import { MiniMap } from '../../components/MapView'
import { FixProofSheet } from '../../components/official/FixProofSheet'
import { PhotoCarousel, type CarouselPhoto } from '../../components/official/PhotoCarousel'
import { RankReasons } from '../../components/official/RankReasons'
import { StatusSheet } from '../../components/official/StatusSheet'
import { AppBar, Screen } from '../../components/shell'
import { StatusTimeline, isFailedCheck } from '../../components/Timeline'
import {
  useComplaint,
  useComplaintReports,
  useDepartments,
  useRealtime,
  useResolutions,
  useStatusEvents,
} from '../../lib/queries'
import { CATEGORY, ageDays, dur, durationHuman, prefersReducedMotion, reference, stamp, timeAgo } from '../../lib/ui'

/** PostgREST: no row for .single() (PGRST116), or an id that is not a uuid (22P02). */
function isNotFound(err: unknown) {
  const code = (err as { code?: string } | null)?.code
  return code === 'PGRST116' || code === '22P02'
}

export function OfficialComplaint() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const complaint = useComplaint(id)
  const events = useStatusEvents(id)
  const reports = useComplaintReports(id)
  const resolutions = useResolutions(id)
  const departments = useDepartments()
  useRealtime(['complaints', 'status_events', 'reports'])

  const [statusOpen, setStatusOpen] = useState(false)
  const [fixOpen, setFixOpen] = useState(false)

  // back to the queue with its filters: history when we came from it, the queue otherwise
  const back = () => (location.key !== 'default' ? navigate(-1) : navigate('/official'))

  const refreshAll = () => {
    void complaint.refetch()
    void events.refetch()
    void resolutions.refetch()
  }

  /* ------------------------------------------------- loading / failure */

  if (!id || (complaint.isError && isNotFound(complaint.error))) {
    return (
      <Screen>
        <AppBar title="Report not found" back onBack={back} />
        <ErrorState
          className="flex-1"
          title="We can't find this report"
          body="It may have been removed, or the link is wrong."
          action={
            <LinkButton to="/official" variant="secondary">
              Back to the queue
            </LinkButton>
          }
        />
      </Screen>
    )
  }

  if (complaint.isError && !complaint.data) {
    return (
      <Screen>
        <AppBar title="Report" back onBack={back} />
        <ErrorState
          className="flex-1"
          title="Couldn't load this report"
          body="Check your connection and try again."
          onRetry={() => void complaint.refetch()}
          retrying={complaint.isFetching}
        />
      </Screen>
    )
  }

  const c = complaint.data
  if (!c) {
    return (
      <Screen>
        <AppBar title="Report" back onBack={back} />
        <LoadingGroup label="Loading the report" className="space-y-4 px-screen">
          <Skeleton className="aspect-photo w-full rounded-card" />
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-40 w-full rounded-card" />
        </LoadingGroup>
      </Screen>
    )
  }

  /* ------------------------------------------------------------ ready */

  const cat = CATEGORY[c.category]
  const closed = c.status === 'resolved' || c.status === 'rejected'
  const days = ageDays(c.created_at)
  const dept = departments.data?.find((d) => d.id === c.department_id)
  const proof = (resolutions.data ?? []).find((r) => r.verified) ?? (resolutions.data ?? [])[0]
  const failedChecks = (events.data ?? []).filter(isFailedCheck).length

  const resident = (reports.data ?? []).filter((r) => r.image_url)
  const photos: CarouselPhoto[] = resident.length
    ? resident.map((r, i) => ({
        id: r.id,
        url: r.image_url!,
        note: r.note,
        alt: `Resident's photo ${resident.length > 1 ? `${i + 1} of ${resident.length} ` : ''}of the ${cat.label.toLowerCase()}, sent ${timeAgo(r.created_at)}`,
      }))
    : c.cover_image_url
      ? [{ id: 'cover', url: c.cover_image_url, note: null, alt: `Resident's photo of the ${cat.label.toLowerCase()}` }]
      : []

  const openFix = () => {
    setStatusOpen(false)
    // let the status sheet finish leaving before the next one rises
    window.setTimeout(() => setFixOpen(true), statusOpen ? dur.slow * 1000 : 0)
  }

  const scrollToHistory = () => {
    const el = document.getElementById('history')
    el?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
    el?.focus({ preventScroll: true })
  }

  return (
    <Screen>
      <AppBar
        title={cat.label}
        subtitle={
          <>
            <span className="num">{reference(c.id)}</span> · reported {timeAgo(c.created_at)}
          </>
        }
        docTitle={`${cat.short} ${reference(c.id)}`}
        back
        onBack={back}
      />

      <div className="space-y-6 px-screen pb-8">
        {/* ------------------------------------------- what, how bad, where it stands */}
        <div>
          <PhotoCarousel photos={photos} />

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
            <StatusTag status={c.status} />
            <SeverityMeter value={c.final_severity} />
          </div>
          {c.ai_summary && <p className="mt-3 max-w-prose text-body text-ink">{c.ai_summary}</p>}

          {failedChecks > 0 && !closed && (
            <p className="mt-3 flex flex-wrap items-center gap-x-2 text-small text-ink2">
              <WarningCircle size={20} weight="fill" className="shrink-0 text-danger" aria-hidden />
              <span>
                <span className="num">{failedChecks}</span> fix {failedChecks === 1 ? 'photo was' : 'photos were'} not
                accepted.
              </span>
              <TextLink onClick={scrollToHistory}>See history</TextLink>
            </p>
          )}
        </div>

        {/* ------------------------------------------------- why it ranks here */}
        {!closed && (
          <section aria-labelledby="why-h">
            <SectionTitle id="why-h">Why it's ranked here</SectionTitle>
            <RankReasons c={c} />
          </section>
        )}

        {/* --------------------------------------------------------- the facts */}
        <section aria-labelledby="details-h">
          <SectionTitle id="details-h">Details</SectionTitle>
          <div className="card overflow-hidden">
            <div className="aspect-wide border-b border-line bg-fill">
              <MiniMap lat={c.lat} lng={c.lng} severity={c.final_severity} />
            </div>
            <dl className="divide-y divide-line">
              <Fact icon={<MapPin size={20} aria-hidden />} label="Where">
                {c.address ?? <span className="num">{`${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}`}</span>}
              </Fact>
              <Fact icon={<Buildings size={20} aria-hidden />} label="Team">
                {dept?.name ?? (departments.isPending ? '…' : 'No team yet')}
              </Fact>
              <Fact icon={<Users size={20} aria-hidden />} label="Reported by">
                <span className="num">{c.report_count}</span> {c.report_count === 1 ? 'person' : 'people'}
              </Fact>
              <Fact icon={<Clock size={20} aria-hidden />} label={c.resolved_at ? 'Time to fix' : 'Open for'}>
                {c.resolved_at
                  ? durationHuman(c.created_at, c.resolved_at)
                  : days >= 1
                    ? `${Math.floor(days)} ${Math.floor(days) === 1 ? 'day' : 'days'}, since ${stamp(c.created_at)}`
                    : `Since ${stamp(c.created_at)}`}
              </Fact>
            </dl>
          </div>
        </section>

        {/* ----------------------------------------------------- proof of work */}
        {c.status === 'resolved' && (
          <section aria-labelledby="proof-h">
            <SectionTitle id="proof-h">Proof of the work</SectionTitle>
            {proof?.after_image_url && c.cover_image_url ? (
              <>
                <BeforeAfter before={c.cover_image_url} after={proof.after_image_url} />
                {!proof.verified && (
                  <p className="mt-3 max-w-prose text-small text-ink">
                    An officer confirmed this fix on site. The AI check did not accept the photo; see the
                    officer's note in the history.
                  </p>
                )}
                {proof.ai_notes && (
                  <p className="mt-3 max-w-prose text-small text-ink2">
                    <span className="font-semibold text-ink">What the AI saw: </span>
                    {proof.ai_notes}
                  </p>
                )}
              </>
            ) : (
              <p className="flex items-start gap-3 rounded-card bg-fill p-4 text-small text-ink2">
                <MagnifyingGlass size={20} className="mt-0.5 shrink-0" aria-hidden />
                Marked as fixed by an officer without an after photo. Their note is in the history below.
              </p>
            )}
          </section>
        )}

        {/* ----------------------------------------------------------- history */}
        <section aria-labelledby="history-h">
          <SectionTitle id="history-h">History</SectionTitle>
          <div id="history" tabIndex={-1} className="card p-4 outline-none">
            {events.isPending ? (
              <LoadingGroup label="Loading the history" className="space-y-4">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex gap-3">
                    <Skeleton className="size-6 shrink-0 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-1/2" />
                      <Skeleton className="h-3.5 w-3/4" />
                    </div>
                  </div>
                ))}
              </LoadingGroup>
            ) : events.isError && !events.data ? (
              <ErrorState
                compact
                title="Couldn't load the history"
                body="The report itself is up to date."
                onRetry={() => void events.refetch()}
                retrying={events.isFetching}
              />
            ) : (
              <StatusTimeline status={c.status} events={events.data ?? []} createdAt={c.created_at} showChecks />
            )}
          </div>
        </section>
      </div>

      {/* --------------------------------------- the thumb zone: what to do next */}
      {!closed && (
        <ActionBar>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" full={false} className="grow basis-36" onClick={() => setStatusOpen(true)}>
              Change status
            </Button>
            <Button full={false} className="grow basis-36" onClick={openFix}>
              Mark as fixed
            </Button>
          </div>
        </ActionBar>
      )}

      <StatusSheet
        complaint={c}
        open={statusOpen}
        onOpenChange={setStatusOpen}
        onChanged={refreshAll}
        onMarkFixed={openFix}
      />
      <FixProofSheet complaint={c} open={fixOpen} onOpenChange={setFixOpen} onSettled={refreshAll} />
    </Screen>
  )
}

/** One fact: label above value (wraps cleanly at 375px and at Larger text). */
function Fact({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="relative py-3 pl-12 pr-4">
      <dt className="text-tiny text-ink2">
        <span className="absolute left-4 top-3.5">{icon}</span>
        {label}
      </dt>
      <dd className="min-w-0 break-words text-body text-ink">{children}</dd>
    </div>
  )
}
