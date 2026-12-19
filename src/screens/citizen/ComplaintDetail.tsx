import {
  Bell,
  Buildings,
  CheckCircle,
  CircleNotch,
  ClipboardText,
  Clock,
  HandsClapping,
  ImageSquare,
  MapPin,
  SealCheck,
  Users,
  WarningCircle,
  XCircle,
} from '@phosphor-icons/react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'

import { BeforeAfter } from '@/components/BeforeAfter'
import { EmptyState } from '@/components/bits'
import { ActionArea, FlowHeader, InlineError } from '@/components/citizen/blocks'
import { Inert } from '@/components/citizen/Inert'
import { backProblem } from '@/components/citizen/messages'
import { StatusBadge } from '@/components/citizen/ReportRow'
import { StatusNotifier } from '@/components/citizen/StatusNotifier'
import { TicketCard } from '@/components/citizen/TicketCard'
import { FixVerifiedIllustration } from '@/components/illustrations'
import { MiniMap } from '@/components/MapView'
import { SharedHero } from '@/components/SharedHero'
import { Screen } from '@/components/shell'
import { StatusTimeline } from '@/components/Timeline'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import {
  useComplaint,
  useComplaintReports,
  useDepartments,
  useRealtime,
  useResolutions,
  useStatusEvents,
} from '@/lib/queries'
import { useAuth } from '@/lib/store'
import type { Complaint, Status, StatusEvent } from '@/lib/types'
import { CATEGORY, STATUS_META, TIMELINE, durationHuman, haptic, reference, shortAddress, stamp, timeAgo } from '@/lib/ui'
import { useUpdates } from '@/lib/updates'
import { cn } from '@/lib/utils'

/* Report detail, redesign v2 (target.md §5, Reference C package detail):
   reference in the header, a big title over its status pill, the photo or
   the before/after proof, status card, ticket, a thin-line timeline and a
   details card. Only the view changed; the data and actions are as before. */

/** PostgREST answers "no row" (PGRST116) or "not a uuid" (22P02) for a bad id. */
function isNotFound(error: unknown) {
  const code = (error as { code?: string } | null)?.code
  return code === 'PGRST116' || code === '22P02'
}

export function ComplaintDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const complaint = useComplaint(id)
  const events = useStatusEvents(id)
  const reports = useComplaintReports(id)
  const resolutions = useResolutions(id)
  const departments = useDepartments()
  const clearUnread = useUpdates((s) => s.clear)
  const [voting, setVoting] = useState(false)
  const [backed, setBacked] = useState(false)
  const [voteError, setVoteError] = useState<string | null>(null)
  useRealtime(['complaints', 'status_events', 'reports'])

  const c = complaint.data

  // opening the report reads its update (and keeps it read while it is open)
  useEffect(() => {
    if (id) clearUnread(id)
  }, [id, c?.status, clearUnread])

  const goBack = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate('/app/reports')
  }

  const mineAlready = backed || (reports.data ?? []).some((r) => r.user_id === user?.id)
  const proof = (resolutions.data ?? []).find((r) => r.verified)
  const dept = departments.data?.find((d) => d.id === c?.department_id)

  const backThis = async () => {
    if (!id || voting) return
    setVoting(true)
    setVoteError(null)
    try {
      const res = await api.upvote(id)
      haptic(10)
      if (res.already) {
        setBacked(true)
        toast.info('You have already backed this report')
      } else if (res.closed) {
        toast.info('This report is already closed')
        void complaint.refetch()
      } else {
        setBacked(true)
        toast.success('Added. The city can see more people are affected.')
        void complaint.refetch()
        void reports.refetch()
      }
    } catch (e) {
      setVoteError(backProblem(e))
    } finally {
      setVoting(false)
    }
  }

  /* --------------------------------------------------------- states */

  if (!id || (complaint.isError && isNotFound(complaint.error))) {
    return (
      <Screen className="bg-background">
        <FlowHeader title="Report not found" onBack={goBack} />
        <div className="my-auto px-screen pb-10">
          <Card>
            <EmptyState
              icon={<ClipboardText size={28} aria-hidden />}
              title="We can't find this report"
              body="It may have been removed, or the link is incomplete. Your own reports are all in My reports."
              action={
                <Button asChild className="w-full">
                  <Link to="/app/reports">Go to My reports</Link>
                </Button>
              }
            />
          </Card>
        </div>
      </Screen>
    )
  }

  if (complaint.isError) {
    return (
      <Screen className="bg-background">
        <FlowHeader title="Report" onBack={goBack} />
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

  if (!c) {
    return (
      <Screen className="bg-background">
        <FlowHeader title="Report" onBack={goBack} />
        <div role="status" aria-label="Loading the report" className="space-y-3 px-screen">
          <Skeleton className="h-8 w-2/3 bg-card" />
          <Skeleton className="aspect-wide w-full rounded-lg bg-card" />
          <Skeleton className="h-24 w-full rounded-lg bg-card" />
          <Skeleton className="h-44 w-full rounded-lg bg-card" />
          <Skeleton className="h-40 w-full rounded-lg bg-card" />
        </div>
      </Screen>
    )
  }

  const open = c.status !== 'resolved' && c.status !== 'rejected'
  const resolved = c.status === 'resolved'
  const label = CATEGORY[c.category].label
  const photos = (reports.data ?? []).filter((r) => r.image_url)

  return (
    <Screen className="bg-background">
      <StatusNotifier exceptId={c.id} />
      <FlowHeader
        title={reference(c.id)}
        docTitle={`${reference(c.id)} ${CATEGORY[c.category].short}`}
        onBack={goBack}
      />

      <div className="flex-1 space-y-3 px-screen pb-8">
        {/* the title block (Reference C: "Package from London" + its pill) */}
        <div className="pb-1">
          <h2 className="text-title text-foreground">{label}</h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <StatusBadge status={c.status} />
            <span className="min-w-0 truncate text-callout text-muted-foreground">{shortAddress(c.address)}</span>
          </div>
        </div>

        {/* lead: the proof when it is fixed, the photo otherwise */}
        {resolved && resolutions.isLoading ? (
          <div role="status" aria-label="Loading the proof photo">
            <Skeleton className="aspect-photo w-full rounded-lg bg-card" />
          </div>
        ) : resolved && proof?.after_image_url && c.cover_image_url ? (
          <figure className="rounded-lg bg-card p-1.5">
            <BeforeAfter
              before={c.cover_image_url}
              after={proof.after_image_url}
              beforeLabel="Reported"
              afterLabel="Fixed"
            />
            <figcaption className="px-2.5 pb-2 pt-2.5 text-callout text-muted-foreground">
              Drag across the photo to compare. {proof.ai_notes}
            </figcaption>
          </figure>
        ) : (
          <SharedHero className="rounded-lg bg-card" radius={20}>
            {c.cover_image_url ? (
              <img
                src={c.cover_image_url}
                alt={`Photo of the ${label.toLowerCase()} at ${shortAddress(c.address)}`}
                className="aspect-wide w-full object-cover"
              />
            ) : (
              <div className="grid aspect-wide w-full place-items-center text-muted-foreground">
                <ImageSquare size={28} aria-hidden />
                <span className="sr-only">No photo</span>
              </div>
            )}
          </SharedHero>
        )}

        <StatusStrip complaint={c} events={events.data ?? []} />

        {/* the ticket: reference + how serious + what the AI saw */}
        <TicketCard reference={reference(c.id)} category={c.category} severity={c.final_severity} status={c.status}>
          {c.ai_summary && (
            <p className="mt-3 rounded-md bg-muted p-3 text-callout text-foreground">{c.ai_summary}</p>
          )}
        </TicketCard>

        {/* what has happened */}
        <section aria-labelledby="timeline-h" className="pt-4">
          <h2 id="timeline-h" className="mb-3 text-heading text-foreground">
            What has happened
          </h2>
          {events.isLoading ? (
            <Card className="space-y-4 p-5" role="status" aria-label="Loading the history">
              {[0, 1, 2].map((n) => (
                <div key={n} className="flex gap-3.5">
                  <Skeleton className="size-4 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-3.5 w-3/4" />
                  </div>
                </div>
              ))}
            </Card>
          ) : events.isError ? (
            <InlineError
              title="Couldn't load the history"
              body="The status above is current. Try again for the full steps."
              onRetry={() => void events.refetch()}
              retrying={events.isFetching}
            />
          ) : (
            <Card className="p-5">
              <StatusTimeline status={c.status} events={events.data ?? []} createdAt={c.created_at} />
            </Card>
          )}
        </section>

        {/* the facts, label above value so long addresses read in full */}
        <section aria-labelledby="facts-h" className="pt-4">
          <h2 id="facts-h" className="mb-3 text-heading text-foreground">
            Details
          </h2>
          <Card className="p-1.5">
            <dl className="divide-y divide-border">
              <Fact icon={<MapPin size={20} aria-hidden />} label="Where">
                {c.address ?? `${c.lat.toFixed(4)}, ${c.lng.toFixed(4)}`}
              </Fact>
              <Fact icon={<Clock size={20} aria-hidden />} label="Reported">
                {stamp(c.created_at)}
              </Fact>
              <Fact icon={<Buildings size={20} aria-hidden />} label="Looked after by">
                {dept?.name ?? (departments.isLoading ? '…' : 'Being sent to a team')}
              </Fact>
              {c.report_count > 1 && (
                <Fact icon={<Users size={20} aria-hidden />} label="People reporting">
                  <span className="num">{c.report_count}</span>
                </Fact>
              )}
              {c.resolved_at && (
                <Fact icon={<SealCheck size={20} aria-hidden />} label="Fixed in">
                  {durationHuman(c.created_at, c.resolved_at)}
                </Fact>
              )}
            </dl>
            <div
              role="img"
              aria-label={`Map of ${shortAddress(c.address)}`}
              className="map-quiet mt-1.5 h-40 overflow-hidden rounded-md"
            >
              <Inert className="size-full">
                <MiniMap lat={c.lat} lng={c.lng} severity={c.final_severity} />
              </Inert>
            </div>
          </Card>
        </section>

        {/* other people's photos */}
        {photos.length > 1 && (
          <section aria-labelledby="photos-h" className="pt-4">
            <h2 id="photos-h" className="mb-3 text-heading text-foreground">
              Photos from {photos.length} people
            </h2>
            <ul className="-mx-screen flex gap-3 overflow-x-auto px-screen pb-1 no-scrollbar">
              {photos.map((r, n) => (
                <li key={r.id} className="shrink-0">
                  <img
                    src={r.image_url!}
                    alt={`${r.user_id === user?.id ? 'Your photo' : `Photo ${n + 1} from a neighbour`}, ${timeAgo(r.created_at)}`}
                    loading="lazy"
                    className="aspect-square w-28 rounded-md object-cover"
                  />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {/* back this report, in thumb reach */}
      {open && (
        <ActionArea>
          {mineAlready ? (
            <p className="flex items-center gap-3 rounded-md bg-accent/25 p-3.5 text-body text-foreground">
              <Bell size={22} weight="fill" className="shrink-0" aria-hidden />
              <span>
                <span className="font-semibold">You’re following this report.</span>{' '}
                <span className="text-foreground/80">We’ll tell you when it changes.</span>
              </span>
            </p>
          ) : (
            <>
              {voteError && (
                <p role="alert" className="mb-3 flex items-start gap-2 text-callout text-destructive">
                  <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
                  {voteError}
                </p>
              )}
              <Button
                size="lg"
                className="w-full"
                onClick={backThis}
                disabled={voting || reports.isLoading}
                aria-busy={voting || reports.isLoading}
                aria-describedby="back-why"
              >
                {voting || reports.isLoading ? (
                  <CircleNotch size={20} className="animate-spin" aria-hidden />
                ) : (
                  <HandsClapping size={20} aria-hidden />
                )}
                I see this too
              </Button>
              <p id="back-why" className="mt-2 text-center text-caption text-muted-foreground">
                More people affected moves it up the city’s list.
              </p>
            </>
          )}
        </ActionArea>
      )}
    </Screen>
  )
}

/* ------------------------------------------------------------- pieces */

/** Where it has got to, in one glance: the status word with an icon, when it
 *  got there, and a five-step progress bar (the timeline below has detail). */
function StatusStrip({ complaint: c, events }: { complaint: Complaint; events: StatusEvent[] }) {
  const meta = STATUS_META[c.status]
  const rejected = c.status === 'rejected'
  const resolved = c.status === 'resolved'
  const index = rejected ? -1 : TIMELINE.indexOf(c.status)
  const since = [...events].reverse().find((e) => e.status === c.status)?.created_at ?? c.updated_at
  const Ico = resolved ? CheckCircle : rejected ? XCircle : Clock

  return (
    <Card className="p-5">
      {resolved && <FixVerifiedIllustration className="mx-auto mb-3 max-w-[15rem]" />}
      <div className="flex items-center gap-3">
        <span
          className={cn(
            'grid size-11 shrink-0 place-items-center rounded-full',
            resolved ? 'bg-primary text-primary-foreground' : isMoving(c.status) ? 'bg-accent text-accent-foreground' : 'bg-muted text-foreground',
          )}
          aria-hidden
        >
          <Ico size={22} weight={resolved ? 'bold' : 'regular'} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-headline text-foreground">
            <span className="sr-only">Status: </span>
            {meta.label}
            <span className="font-normal text-muted-foreground"> · {timeAgo(since)}</span>
          </p>
          <p className="text-callout text-muted-foreground">
            {resolved && c.resolved_at ? `Fixed in ${durationHuman(c.created_at, c.resolved_at)}` : meta.blurb}
          </p>
        </div>
        {!rejected && (
          <span className="num shrink-0 text-caption text-muted-foreground">
            Step {index + 1} of {TIMELINE.length}
          </span>
        )}
      </div>
      {!rejected && (
        <div className="mt-4 grid grid-cols-5 gap-1" aria-hidden>
          {TIMELINE.map((s: Status, i) => (
            <span key={s} className={cn('h-1.5 rounded-full', i <= index ? 'bg-foreground' : 'bg-border')} />
          ))}
        </div>
      )}
    </Card>
  )
}

/** Still moving (not fixed, not closed): wears the yellow status accent. */
function isMoving(s: Status) {
  return s !== 'resolved' && s !== 'rejected'
}

/** One label/value line (Reference B profile rows), label above value. */
function Fact({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 px-3.5 py-3">
      <span className="mt-0.5 shrink-0 text-foreground">{icon}</span>
      <div className="min-w-0">
        <dt className="text-caption text-muted-foreground">{label}</dt>
        <dd className="break-words text-body text-foreground">{children}</dd>
      </div>
    </div>
  )
}
