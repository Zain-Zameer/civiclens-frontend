import { Buildings, Clock, MagnifyingGlass, MapPin, Users, WarningCircle } from '@phosphor-icons/react'
import { useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'

import { BeforeAfter } from '@/components/BeforeAfter'
import { ActionArea, FlowHeader, InlineError } from '@/components/citizen/blocks'
import { StatusBadge } from '@/components/citizen/ReportRow'
import { MiniMap } from '@/components/MapView'
import { FixProofSheet } from '@/components/official/FixProofSheet'
import { PhotoCarousel, type CarouselPhoto } from '@/components/official/PhotoCarousel'
import { RankReasons } from '@/components/official/RankReasons'
import { StatusSheet } from '@/components/official/StatusSheet'
import { SeverityBar } from '@/components/severity'
import { Screen } from '@/components/shell'
import { StatusTimeline, isFailedCheck } from '@/components/Timeline'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  useComplaint,
  useComplaintReports,
  useDepartments,
  useRealtime,
  useResolutions,
  useStatusEvents,
} from '@/lib/queries'
import { CATEGORY, ageDays, dur, durationHuman, prefersReducedMotion, reference, stamp, timeAgo } from '@/lib/ui'

/* One report for an officer, redesign v2 (Reference C detail): reference in
   the header, title + status, photos, how serious, why it ranks, details,
   proof, history, and the two actions in a white bottom area. Only the view
   changed; every query, sheet and action is as before. */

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
      <Screen className="bg-background">
        <FlowHeader title="Report not found" onBack={back} />
        <div className="my-auto px-screen pb-10">
          <Card className="flex flex-col items-center px-6 py-8 text-center" role="alert">
            <span className="grid size-12 place-items-center rounded-full bg-severity-dangerous-tint text-destructive" aria-hidden>
              <WarningCircle size={26} weight="fill" />
            </span>
            <h2 className="mt-3 text-heading text-foreground">We can't find this report</h2>
            <p className="mt-1 text-body text-muted-foreground">It may have been removed, or the link is wrong.</p>
            <Button asChild variant="outline" className="mt-5 w-full">
              <Link to="/official">Back to the queue</Link>
            </Button>
          </Card>
        </div>
      </Screen>
    )
  }

  if (complaint.isError && !complaint.data) {
    return (
      <Screen className="bg-background">
        <FlowHeader title="Report" onBack={back} />
        <div className="my-auto px-screen pb-10">
          <InlineError
            title="Couldn't load this report"
            onRetry={() => void complaint.refetch()}
            retrying={complaint.isFetching}
          />
        </div>
      </Screen>
    )
  }

  const c = complaint.data
  if (!c) {
    return (
      <Screen className="bg-background">
        <FlowHeader title="Report" onBack={back} />
        <div role="status" aria-label="Loading the report" className="space-y-3 px-screen">
          <Skeleton className="h-8 w-2/3 bg-card" />
          <Skeleton className="aspect-photo w-full rounded-lg bg-card" />
          <Skeleton className="h-28 w-full rounded-lg bg-card" />
          <Skeleton className="h-40 w-full rounded-lg bg-card" />
        </div>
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
    <Screen className="bg-background">
      <FlowHeader title={reference(c.id)} docTitle={`${cat.short} ${reference(c.id)}`} onBack={back} />

      <div className="space-y-3 px-screen pb-8">
        {/* ------------------------------------------- what, how bad, where it stands */}
        <div className="pb-1">
          <h2 className="text-title text-foreground">{cat.label}</h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <StatusBadge status={c.status} />
            <span className="text-callout text-muted-foreground">reported {timeAgo(c.created_at)}</span>
          </div>
        </div>

        <PhotoCarousel photos={photos} />

        <Card className="p-5">
          <p className="mb-2 text-caption text-muted-foreground">How serious</p>
          <SeverityBar value={c.final_severity} />
          {c.ai_summary && (
            <p className="mt-4 max-w-prose rounded-md bg-muted p-3 text-callout text-foreground">{c.ai_summary}</p>
          )}

          {failedChecks > 0 && !closed && (
            <p className="mt-3 flex flex-wrap items-center gap-x-2 rounded-md bg-severity-dangerous-tint px-3 py-2.5 text-callout text-foreground">
              <WarningCircle size={20} weight="fill" className="shrink-0 text-destructive" aria-hidden />
              <span>
                <span className="num">{failedChecks}</span> fix {failedChecks === 1 ? 'photo was' : 'photos were'} not
                accepted.
              </span>
              <Button variant="link" className="text-callout" onClick={scrollToHistory}>
                See history
              </Button>
            </p>
          )}
        </Card>

        {/* ------------------------------------------------- why it ranks here */}
        {!closed && (
          <section aria-labelledby="why-h" className="pt-4">
            <h2 id="why-h" className="mb-3 text-heading text-foreground">
              Why it's ranked here
            </h2>
            <Card className="p-4">
              <RankReasons c={c} />
            </Card>
          </section>
        )}

        {/* --------------------------------------------------------- the facts */}
        <section aria-labelledby="details-h" className="pt-4">
          <h2 id="details-h" className="mb-3 text-heading text-foreground">
            Details
          </h2>
          <Card className="p-1.5">
            <div className="map-quiet aspect-wide overflow-hidden rounded-md bg-muted">
              <MiniMap lat={c.lat} lng={c.lng} severity={c.final_severity} />
            </div>
            <dl className="divide-y divide-border">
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
          </Card>
        </section>

        {/* ----------------------------------------------------- proof of work */}
        {c.status === 'resolved' && (
          <section aria-labelledby="proof-h" className="pt-4">
            <h2 id="proof-h" className="mb-3 text-heading text-foreground">
              Proof of the work
            </h2>
            {proof?.after_image_url && c.cover_image_url ? (
              <div className="rounded-lg bg-card p-1.5">
                <BeforeAfter before={c.cover_image_url} after={proof.after_image_url} />
                {!proof.verified && (
                  <p className="mx-2 mt-3 max-w-prose text-callout text-foreground">
                    An officer confirmed this fix on site. The AI check did not accept the photo; see the
                    officer's note in the history.
                  </p>
                )}
                {proof.ai_notes && (
                  <p className="mx-2 mb-2 mt-3 max-w-prose text-callout text-muted-foreground">
                    <span className="font-semibold text-foreground">What the AI saw: </span>
                    {proof.ai_notes}
                  </p>
                )}
              </div>
            ) : (
              <p className="flex items-start gap-3 rounded-lg bg-card p-4 text-callout text-muted-foreground">
                <MagnifyingGlass size={20} className="mt-0.5 shrink-0 text-foreground" aria-hidden />
                Marked as fixed by an officer without an after photo. Their note is in the history below.
              </p>
            )}
          </section>
        )}

        {/* ----------------------------------------------------------- history */}
        <section aria-labelledby="history-h" className="pt-4">
          <h2 id="history-h" className="mb-3 text-heading text-foreground">
            History
          </h2>
          <div id="history" tabIndex={-1} className="rounded-lg bg-card p-5 outline-none">
            {events.isPending ? (
              <div role="status" aria-label="Loading the history" className="space-y-4">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex gap-3">
                    <Skeleton className="size-4 shrink-0 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-1/2" />
                      <Skeleton className="h-3.5 w-3/4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : events.isError && !events.data ? (
              <InlineError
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
        <ActionArea>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" className="grow basis-36" onClick={() => setStatusOpen(true)}>
              Change status
            </Button>
            <Button className="grow basis-36" onClick={openFix}>
              Mark as fixed
            </Button>
          </div>
        </ActionArea>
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
    <div className="flex items-start gap-3 px-3.5 py-3">
      <span className="mt-0.5 shrink-0 text-foreground">{icon}</span>
      <div className="min-w-0">
        <dt className="text-caption text-muted-foreground">{label}</dt>
        <dd className="min-w-0 break-words text-body text-foreground">{children}</dd>
      </div>
    </div>
  )
}
