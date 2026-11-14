import { Buildings, Clock, HandsClapping, MapPin, SealCheck, Users } from '@phosphor-icons/react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'

import { BeforeAfter } from '../../components/BeforeAfter'
import { Button, SectionTitle, Skeleton, TicketStub } from '../../components/bits'
import { MiniMap } from '../../components/MapView'
import { SharedHero } from '../../components/SharedHero'
import { AppBar, Screen } from '../../components/shell'
import { StatusTimeline } from '../../components/Timeline'
import { ApiError, api } from '../../lib/api'
import {
  useComplaint,
  useComplaintReports,
  useDepartments,
  useRealtime,
  useResolutions,
  useStatusEvents,
} from '../../lib/queries'
import { useAuth } from '../../lib/store'
import { CATEGORY, durationHuman, haptic, reference, stamp } from '../../lib/ui'

export function ComplaintDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const complaint = useComplaint(id)
  const events = useStatusEvents(id)
  const reports = useComplaintReports(id)
  const resolutions = useResolutions(id)
  const departments = useDepartments()
  const [voting, setVoting] = useState(false)
  useRealtime(['complaints', 'status_events', 'reports'])

  const c = complaint.data
  const mineAlready = (reports.data ?? []).some((r) => r.user_id === user?.id)
  const proof = (resolutions.data ?? []).find((r) => r.verified)
  const dept = departments.data?.find((d) => d.id === c?.department_id)

  const backThis = async () => {
    if (!id || voting) return
    setVoting(true)
    try {
      const res = await api.upvote(id)
      haptic(10)
      if (res.already) toast.info('You have already backed this report')
      else if (res.closed) toast.info('This report is already closed')
      else {
        toast.success('Added. The city sees that more people are affected.')
        void complaint.refetch()
        void reports.refetch()
      }
    } catch (e) {
      toast.error((e as ApiError).message)
    } finally {
      setVoting(false)
    }
  }

  if (complaint.isLoading || !c) {
    return (
      <Screen>
        <AppBar title="Report" back />
        <div className="space-y-4 px-screen">
          <Skeleton className="h-52 w-full rounded-card" />
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-36 w-full rounded-card" />
        </div>
      </Screen>
    )
  }

  const open = c.status !== 'resolved' && c.status !== 'rejected'

  return (
    <Screen>
      <AppBar title={CATEGORY[c.category].short} back onBack={() => navigate(-1)} />

      <div className="px-screen pb-8">
        <SharedHero className="rounded-card border border-line" radius={16}>
          {c.cover_image_url ? (
            <img
              src={c.cover_image_url}
              alt={CATEGORY[c.category].label}
              className="h-[210px] w-full object-cover"
            />
          ) : (
            <div className="h-[210px] w-full bg-fill" />
          )}
        </SharedHero>

        <h1 className="mt-4 text-title text-ink">{CATEGORY[c.category].label}</h1>

        {/* the ticket: reference + how serious */}
        <div className="mt-4">
          <TicketStub
            reference={reference(c.id)}
            category={c.category}
            severity={c.final_severity}
            status={c.status}
          >
            <p className="mt-3 text-small text-ink2">{c.ai_summary}</p>
          </TicketStub>
        </div>

        {/* facts */}
        <dl className="mt-4 divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
          <Row icon={<MapPin size={20} aria-hidden />} label="Where">
            {c.address ?? `${c.lat.toFixed(4)}, ${c.lng.toFixed(4)}`}
          </Row>
          <Row icon={<Clock size={20} aria-hidden />} label="Reported">
            {stamp(c.created_at)}
          </Row>
          <Row icon={<Buildings size={20} aria-hidden />} label="Looked after by">
            {dept?.name ?? 'Being sent to a team'}
          </Row>
          {c.report_count > 1 && (
            <Row icon={<Users size={20} aria-hidden />} label="People reporting">
              <span className="num">{c.report_count}</span>
            </Row>
          )}
          {c.resolved_at && (
            <Row icon={<SealCheck size={20} aria-hidden />} label="Fixed in">
              {durationHuman(c.created_at, c.resolved_at)}
            </Row>
          )}
        </dl>

        {/* proof */}
        {c.status === 'resolved' && proof?.after_image_url && c.cover_image_url && (
          <section className="mt-8">
            <SectionTitle>Proof of the work</SectionTitle>
            <BeforeAfter before={c.cover_image_url} after={proof.after_image_url} className="h-[220px]" />
            {proof.ai_notes && (
              <p className="mt-3 rounded-card border border-line bg-surface p-4 text-small text-ink2">
                {proof.ai_notes}
              </p>
            )}
          </section>
        )}

        {/* map */}
        <section className="mt-8">
          <SectionTitle>On the map</SectionTitle>
          <div className="h-[160px] overflow-hidden rounded-card border border-line">
            <MiniMap lat={c.lat} lng={c.lng} severity={c.final_severity} />
          </div>
        </section>

        {/* timeline */}
        <section className="mt-8">
          <SectionTitle>What has happened</SectionTitle>
          <div className="card p-4">
            <StatusTimeline status={c.status} events={events.data ?? []} createdAt={c.created_at} />
          </div>
        </section>

        {/* other people's photos */}
        {(reports.data?.length ?? 0) > 1 && (
          <section className="mt-8">
            <SectionTitle>Photos from {reports.data!.length} people</SectionTitle>
            <div className="-mx-screen flex gap-3 overflow-x-auto px-screen pb-1 no-scrollbar">
              {reports.data!.map((r) =>
                r.image_url ? (
                  <img
                    key={r.id}
                    src={r.image_url}
                    alt=""
                    loading="lazy"
                    className="h-24 w-24 shrink-0 rounded-input border border-line object-cover"
                  />
                ) : null,
              )}
            </div>
          </section>
        )}

        {/* back this report */}
        {open && (
          <section className="mt-8 rounded-card border border-line bg-surface p-5">
            <h2 className="text-section text-ink">Do you see this too?</h2>
            <p className="mt-1.5 text-body text-ink2">
              When more people report the same problem, the city moves it up the list.
            </p>
            <Button
              className="mt-4"
              variant={mineAlready ? 'secondary' : 'primary'}
              loading={voting}
              disabled={mineAlready}
              onClick={backThis}
            >
              <HandsClapping size={20} weight="fill" aria-hidden />
              {mineAlready ? 'You have backed this' : 'I see this too'}
            </Button>
          </section>
        )}
      </div>
    </Screen>
  )
}

function Row({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-start gap-3 px-4 py-3.5">
      <span className="mt-0.5 shrink-0 text-ink2">{icon}</span>
      <dt className="w-[7.5rem] shrink-0 text-small text-ink2">{label}</dt>
      <dd className="min-w-0 flex-1 text-body text-ink">{children}</dd>
    </div>
  )
}
