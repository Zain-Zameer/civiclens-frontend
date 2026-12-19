import {
  Bell,
  Buildings,
  CheckCircle,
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
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'

import { BeforeAfter } from '../../components/BeforeAfter'
import { FixVerifiedIllustration } from '../../components/illustrations'
import {
  ActionBar,
  Button,
  EmptyState,
  ErrorState,
  LinkButton,
  LoadingGroup,
  SectionTitle,
  Skeleton,
  TicketStub,
} from '../../components/bits'
import { Inert } from '../../components/citizen/Inert'
import { backProblem } from '../../components/citizen/messages'
import { StatusNotifier } from '../../components/citizen/StatusNotifier'
import { MiniMap } from '../../components/MapView'
import { SharedHero } from '../../components/SharedHero'
import { AppBar, Screen } from '../../components/shell'
import { StatusTimeline } from '../../components/Timeline'
import { api } from '../../lib/api'
import {
  useComplaint,
  useComplaintReports,
  useDepartments,
  useRealtime,
  useResolutions,
  useStatusEvents,
} from '../../lib/queries'
import { useAuth } from '../../lib/store'
import type { Complaint, Status, StatusEvent } from '../../lib/types'
import {
  CATEGORY,
  STATUS_META,
  TIMELINE,
  cn,
  durationHuman,
  haptic,
  reference,
  shortAddress,
  stamp,
  timeAgo,
} from '../../lib/ui'
import { useUpdates } from '../../lib/updates'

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
      <Screen>
        <AppBar title="Report not found" back onBack={goBack} />
        <EmptyState
          className="my-auto"
          icon={<ClipboardText size={28} aria-hidden />}
          title="We can't find this report"
          body="It may have been removed, or the link is incomplete. Your own reports are all in My reports."
          action={<LinkButton to="/app/reports">Go to My reports</LinkButton>}
        />
      </Screen>
    )
  }

  if (complaint.isError) {
    return (
      <Screen>
        <AppBar title="Report" back onBack={goBack} />
        <ErrorState
          className="my-auto"
          title="Couldn't load this report"
          body="Check your connection and try again."
          onRetry={() => void complaint.refetch()}
          retrying={complaint.isFetching}
        />
      </Screen>
    )
  }

  if (!c) {
    return (
      <Screen>
        <AppBar title="Report" back onBack={goBack} />
        <LoadingGroup label="Loading the report" className="space-y-4 px-screen">
          <Skeleton className="aspect-wide w-full rounded-card" />
          <Skeleton className="h-20 w-full rounded-card" />
          <Skeleton className="h-44 w-full rounded-card" />
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-40 w-full rounded-card" />
        </LoadingGroup>
      </Screen>
    )
  }

  const open = c.status !== 'resolved' && c.status !== 'rejected'
  const resolved = c.status === 'resolved'
  const label = CATEGORY[c.category].label
  const photos = (reports.data ?? []).filter((r) => r.image_url)

  return (
    <Screen>
      <StatusNotifier exceptId={c.id} />
      <AppBar
        title={label}
        subtitle={
          <>
            <span className="num">{reference(c.id)}</span> · {shortAddress(c.address)}
          </>
        }
        docTitle={`${reference(c.id)} ${CATEGORY[c.category].short}`}
        back
        onBack={goBack}
      />

      <div className="flex-1 space-y-4 px-screen pb-8">
        {/* lead: the proof when it is fixed, the photo otherwise */}
        {resolved && resolutions.isLoading ? (
          <LoadingGroup label="Loading the proof photo">
            <Skeleton className="aspect-photo w-full rounded-card" />
          </LoadingGroup>
        ) : resolved && proof?.after_image_url && c.cover_image_url ? (
          <figure>
            <BeforeAfter
              before={c.cover_image_url}
              after={proof.after_image_url}
              beforeLabel="Reported"
              afterLabel="Fixed"
            />
            <figcaption className="mt-2 text-small text-ink2">
              Drag across the photo to compare. {proof.ai_notes}
            </figcaption>
          </figure>
        ) : (
          <SharedHero className="rounded-card border border-line bg-fill" radius={16}>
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
        <TicketStub reference={reference(c.id)} category={c.category} severity={c.final_severity} status={c.status}>
          {c.ai_summary && <p className="mt-3 text-small text-ink2">{c.ai_summary}</p>}
        </TicketStub>

        {/* what has happened */}
        <section aria-labelledby="timeline-h" className="pt-4">
          <SectionTitle id="timeline-h">What has happened</SectionTitle>
          {events.isLoading ? (
            <LoadingGroup label="Loading the history" className="card space-y-4 p-4">
              {[0, 1, 2].map((n) => (
                <div key={n} className="flex gap-3.5">
                  <Skeleton className="size-6 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-3.5 w-3/4" />
                  </div>
                </div>
              ))}
            </LoadingGroup>
          ) : events.isError ? (
            <ErrorState
              compact
              title="Couldn't load the history"
              body="The status above is current. Try again for the full steps."
              onRetry={() => void events.refetch()}
              retrying={events.isFetching}
            />
          ) : (
            <div className="card p-4">
              <StatusTimeline status={c.status} events={events.data ?? []} createdAt={c.created_at} />
            </div>
          )}
        </section>

        {/* the facts, label above value so long addresses read in full */}
        <section aria-labelledby="facts-h" className="pt-4">
          <SectionTitle id="facts-h">Details</SectionTitle>
          <dl className="card divide-y divide-line">
            <Fact icon={<MapPin size={16} aria-hidden />} label="Where">
              {c.address ?? `${c.lat.toFixed(4)}, ${c.lng.toFixed(4)}`}
            </Fact>
            <Fact icon={<Clock size={16} aria-hidden />} label="Reported">
              {stamp(c.created_at)}
            </Fact>
            <Fact icon={<Buildings size={16} aria-hidden />} label="Looked after by">
              {dept?.name ?? (departments.isLoading ? '…' : 'Being sent to a team')}
            </Fact>
            {c.report_count > 1 && (
              <Fact icon={<Users size={16} aria-hidden />} label="People reporting">
                <span className="num">{c.report_count}</span>
              </Fact>
            )}
            {c.resolved_at && (
              <Fact icon={<SealCheck size={16} aria-hidden />} label="Fixed in">
                {durationHuman(c.created_at, c.resolved_at)}
              </Fact>
            )}
          </dl>
          <div
            role="img"
            aria-label={`Map of ${shortAddress(c.address)}`}
            className="mt-3 h-40 overflow-hidden rounded-card border border-line"
          >
            <Inert className="size-full">
              <MiniMap lat={c.lat} lng={c.lng} severity={c.final_severity} />
            </Inert>
          </div>
        </section>

        {/* other people's photos */}
        {photos.length > 1 && (
          <section aria-labelledby="photos-h" className="pt-4">
            <SectionTitle id="photos-h">Photos from {photos.length} people</SectionTitle>
            <ul className="-mx-screen flex gap-3 overflow-x-auto px-screen pb-1 no-scrollbar">
              {photos.map((r, n) => (
                <li key={r.id} className="shrink-0">
                  <img
                    src={r.image_url!}
                    alt={`${r.user_id === user?.id ? 'Your photo' : `Photo ${n + 1} from a neighbour`}, ${timeAgo(r.created_at)}`}
                    loading="lazy"
                    className="aspect-square w-28 rounded-input border border-line object-cover"
                  />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {/* back this report, in thumb reach */}
      {open && (
        <ActionBar>
          {mineAlready ? (
            <p className="flex min-h-control items-center gap-3 text-body text-ink">
              <Bell size={22} className="shrink-0 text-primary" aria-hidden />
              <span>
                <span className="font-semibold">You’re following this report.</span>{' '}
                <span className="text-ink2">We’ll tell you when it changes.</span>
              </span>
            </p>
          ) : (
            <>
              {voteError && (
                <p role="alert" className="mb-3 flex items-start gap-2 text-small text-danger">
                  <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
                  {voteError}
                </p>
              )}
              <Button
                loading={voting || reports.isLoading}
                onClick={backThis}
                icon={<HandsClapping size={20} aria-hidden />}
                aria-describedby="back-why"
              >
                I see this too
              </Button>
              <p id="back-why" className="mt-2 text-center text-tiny text-ink2">
                More people affected moves it up the city’s list.
              </p>
            </>
          )}
        </ActionBar>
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
    <div className="card p-4">
      {resolved && <FixVerifiedIllustration className="mx-auto mb-2 max-w-[15rem]" />}
      <div className="flex items-center gap-3">
        <span
          className={cn(
            'grid size-10 shrink-0 place-items-center rounded-full',
            resolved ? 'bg-primary-tint text-primary' : 'bg-fill text-ink2',
          )}
          aria-hidden
        >
          <Ico size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-label text-ink">
            <span className="sr-only">Status: </span>
            {meta.label}
            <span className="font-normal text-ink2"> · {timeAgo(since)}</span>
          </p>
          <p className="text-small text-ink2">
            {resolved && c.resolved_at ? `Fixed in ${durationHuman(c.created_at, c.resolved_at)}` : meta.blurb}
          </p>
        </div>
        {!rejected && (
          <span className="num shrink-0 text-tiny text-ink2">
            Step {index + 1} of {TIMELINE.length}
          </span>
        )}
      </div>
      {!rejected && (
        <div className="mt-3 grid grid-cols-5 gap-1" aria-hidden>
          {TIMELINE.map((s: Status, i) => (
            <span key={s} className={cn('h-1.5 rounded-full', i <= index ? 'bg-primary' : 'bg-line')} />
          ))}
        </div>
      )}
    </div>
  )
}

function Fact({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="px-4 py-3">
      <dt className="flex items-center gap-1.5 text-tiny text-ink2">
        {icon}
        {label}
      </dt>
      <dd className="mt-0.5 text-body text-ink">{children}</dd>
    </div>
  )
}
