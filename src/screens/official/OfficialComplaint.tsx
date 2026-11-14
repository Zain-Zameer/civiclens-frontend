import {
  Buildings,
  Camera,
  Check,
  Clock,
  Hammer,
  MapPin,
  SealCheck,
  Users,
  WarningCircle,
  X,
} from '@phosphor-icons/react'
import confetti from 'canvas-confetti'
import { AnimatePresence, motion } from 'framer-motion'
import { useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'

import { BeforeAfter, CompareScan } from '../../components/BeforeAfter'
import { Button, SectionTitle, SeverityMeter, Skeleton, StatusTag, TicketStub } from '../../components/bits'
import { MiniMap } from '../../components/MapView'
import { Sheet } from '../../components/Sheet'
import { SharedHero } from '../../components/SharedHero'
import { AppBar, Screen } from '../../components/shell'
import { StatusTimeline } from '../../components/Timeline'
import { ApiError, api } from '../../lib/api'
import { preparePhoto } from '../../lib/photo'
import {
  useComplaint,
  useComplaintReports,
  useDepartments,
  useRealtime,
  useResolutions,
  useStatusEvents,
} from '../../lib/queries'
import { CATEGORY, ageDays, cn, durationHuman, ease, haptic, prefersReducedMotion, reference, stamp } from '../../lib/ui'
import type { Status, VerifyResult } from '../../lib/types'

const NEXT_ACTIONS: { status: Status; label: string; icon: typeof Check }[] = [
  { status: 'verified', label: 'Checked', icon: SealCheck },
  { status: 'assigned', label: 'Assigned', icon: Users },
  { status: 'in_progress', label: 'Being fixed', icon: Hammer },
]

export function OfficialComplaint() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const complaint = useComplaint(id)
  const events = useStatusEvents(id)
  const reports = useComplaintReports(id)
  const resolutions = useResolutions(id)
  const departments = useDepartments()
  useRealtime(['complaints', 'status_events', 'reports'])

  const [busy, setBusy] = useState<string | null>(null)
  const [resolveOpen, setResolveOpen] = useState(false)
  const [afterPreview, setAfterPreview] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  const [outcome, setOutcome] = useState<VerifyResult | null>(null)
  const [slide, setSlide] = useState(0)
  const fileRef = useRef<HTMLInputElement>(null)

  const c = complaint.data
  const photos = (reports.data ?? []).filter((r) => r.image_url)
  const proof = (resolutions.data ?? []).find((r) => r.verified)
  const dept = departments.data?.find((d) => d.id === c?.department_id)

  const changeStatus = async (status: Status) => {
    if (!id) return
    setBusy(status)
    try {
      await api.setStatus(id, status)
      haptic(10)
      void complaint.refetch()
      void events.refetch()
    } catch (e) {
      toast.error((e as ApiError).message)
    } finally {
      setBusy(null)
    }
  }

  const onAfterPhoto = async (file: File | undefined) => {
    if (!file || !id) return
    haptic(10)
    setOutcome(null)
    const prepared = await preparePhoto(file)
    setAfterPreview(prepared.previewUrl)
    setChecking(true)
    const started = Date.now()
    try {
      const res = await api.verify(id, prepared.blob)
      const hold = prefersReducedMotion() ? 100 : Math.max(0, 1800 - (Date.now() - started))
      setTimeout(() => {
        setChecking(false)
        setOutcome(res)
        haptic(res.verified ? [12, 30, 12] : [30, 50, 30])
        if (res.verified && !prefersReducedMotion()) {
          void confetti({
            particleCount: 60,
            spread: 60,
            origin: { y: 0.7 },
            colors: ['#1F6F4A', '#F2C230', '#FFFFFF'],
            disableForReducedMotion: true,
          })
        }
        void complaint.refetch()
        void events.refetch()
        void resolutions.refetch()
      }, hold)
    } catch (e) {
      setChecking(false)
      toast.error((e as ApiError).message)
    }
  }

  const override = async () => {
    if (!id) return
    setBusy('override')
    try {
      await api.forceResolve(id, 'Officer confirmed the work on site.')
      haptic(10)
      toast.success('Marked as fixed')
      setResolveOpen(false)
      setOutcome(null)
      void complaint.refetch()
      void events.refetch()
    } catch (e) {
      toast.error((e as ApiError).message)
    } finally {
      setBusy(null)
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

  const closed = c.status === 'resolved' || c.status === 'rejected'
  const days = ageDays(c.created_at)

  return (
    <Screen>
      <AppBar
        title={CATEGORY[c.category].short}
        subtitle={`${reference(c.id)} · priority ${c.priority_score.toFixed(1)}`}
        back
        onBack={() => navigate('/official')}
        right={<StatusTag status={c.status} />}
      />

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          // clear it so picking the same photo again after "Try another photo" still fires
          e.target.value = ''
          void onAfterPhoto(file)
        }}
      />

      <div className="px-screen pb-8">
        {/* photos from residents */}
        <SharedHero className="relative rounded-card border border-line" radius={16}>
          <div
            className="flex snap-x snap-mandatory overflow-x-auto no-scrollbar"
            onScroll={(e) => {
              const el = e.currentTarget
              setSlide(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)))
            }}
          >
            {(photos.length
              ? photos
              : [{ id: 'cover', image_url: c.cover_image_url, note: null }]
            ).map((p) => (
              <div key={p.id} className="relative h-[220px] w-full shrink-0 snap-center bg-fill">
                {p.image_url && <img src={p.image_url} alt="" className="h-full w-full object-cover" />}
                {'note' in p && p.note && (
                  <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-4 pb-3 pt-10 text-small text-white">
                    {p.note}
                  </p>
                )}
              </div>
            ))}
          </div>
          {photos.length > 1 && (
            <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
              {photos.map((p, i) => (
                <span
                  key={p.id}
                  className={cn(
                    'h-2 rounded-full bg-white transition-all duration-200',
                    i === slide ? 'w-5' : 'w-2 opacity-60',
                  )}
                />
              ))}
            </div>
          )}
        </SharedHero>

        <h1 className="mt-4 text-section text-ink">{CATEGORY[c.category].label}</h1>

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
            {c.address ?? `${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}`}
          </Row>
          <Row icon={<Buildings size={20} aria-hidden />} label="Team">
            {dept?.name ?? '—'}
          </Row>
          <Row icon={<Users size={20} aria-hidden />} label="People reporting">
            <span className="num">{c.report_count}</span>
          </Row>
          <Row icon={<Clock size={20} aria-hidden />} label="Age">
            {c.resolved_at
              ? `fixed in ${durationHuman(c.created_at, c.resolved_at)}`
              : days >= 1
                ? `${Math.floor(days)} days open`
                : `reported ${stamp(c.created_at)}`}
          </Row>
        </dl>

        {/* nearby sensitive places */}
        {c.near_sensitive_place?.found && (
          <div className="mt-4 rounded-card border border-line bg-surface p-4">
            <p className="flex items-center gap-2 text-label text-ink">
              <WarningCircle size={20} weight="fill" className="text-sev4" aria-hidden />
              Sensitive places within {c.near_sensitive_place.radius_m} m
            </p>
            <ul className="mt-2 space-y-1">
              {c.near_sensitive_place.items.slice(0, 4).map((p) => (
                <li key={`${p.kind}-${p.name}`} className="text-small text-ink2">
                  {p.name} · <span className="num">{p.distance_m} m</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* map */}
        <div className="mt-4 h-[150px] overflow-hidden rounded-card border border-line">
          <MiniMap lat={c.lat} lng={c.lng} severity={c.final_severity} />
        </div>

        {/* actions */}
        {!closed && (
          <section className="mt-8">
            <SectionTitle>Move this on</SectionTitle>
            <div className="grid grid-cols-3 gap-2">
              {NEXT_ACTIONS.map(({ status, label, icon: Ico }) => {
                const active = c.status === status
                return (
                  <button
                    key={status}
                    disabled={active || !!busy}
                    onClick={() => changeStatus(status)}
                    className={cn(
                      'flex min-h-[72px] flex-col items-center justify-center gap-1.5 rounded-input border text-small font-semibold press focus-ring disabled:opacity-60',
                      active
                        ? 'border-primary bg-primary-tint text-primary'
                        : 'border-line bg-surface text-ink',
                    )}
                  >
                    <Ico size={22} weight={active ? 'fill' : 'regular'} aria-hidden />
                    {label}
                  </button>
                )
              })}
            </div>

            <div className="mt-3 space-y-3">
              <Button
                onClick={() => {
                  setResolveOpen(true)
                  setOutcome(null)
                  setAfterPreview(null)
                }}
              >
                <Camera size={20} weight="fill" aria-hidden /> Mark as fixed with a photo
              </Button>
              <Button
                variant="secondary"
                loading={busy === 'rejected'}
                onClick={() => changeStatus('rejected')}
              >
                <X size={20} aria-hidden /> Close without work
              </Button>
            </div>
          </section>
        )}

        {/* proof */}
        {c.status === 'resolved' && proof?.after_image_url && c.cover_image_url && (
          <section className="mt-8">
            <SectionTitle>Proof of the work</SectionTitle>
            <BeforeAfter before={c.cover_image_url} after={proof.after_image_url} className="h-[210px]" />
            <p className="mt-3 rounded-card border border-line bg-surface p-4 text-small text-ink2">
              {proof.ai_notes}
            </p>
          </section>
        )}

        {/* audit trail */}
        <section className="mt-8">
          <SectionTitle>History</SectionTitle>
          <div className="card p-4">
            <StatusTimeline
              status={c.status}
              events={events.data ?? []}
              createdAt={c.created_at}
              showChecks
            />
          </div>
        </section>
      </div>

      {/* ------------------------------------------------- resolve sheet */}
      <Sheet open={resolveOpen} onOpenChange={setResolveOpen} title="Mark as fixed">
        <div className="px-screen pb-8">
          <h2 className="text-section text-ink">Add the "after" photo</h2>
          <p className="mt-1.5 text-body text-ink2">
            Stand roughly where the resident stood. We check that the problem is gone and that it is
            the same place.
          </p>

          <AnimatePresence mode="wait">
            {!afterPreview ? (
              <motion.div key="pick" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <button
                  onClick={() => fileRef.current?.click()}
                  className="mt-5 flex w-full flex-col items-center gap-3 rounded-card border-[1.5px] border-dashed border-line2 bg-surface px-6 py-10 press focus-ring hover:border-primary"
                >
                  <span className="grid h-14 w-14 place-items-center rounded-full bg-primary text-white">
                    <Camera size={28} weight="fill" aria-hidden />
                  </span>
                  <span className="text-body font-semibold text-ink">Take or choose a photo</span>
                </button>
              </motion.div>
            ) : checking ? (
              <motion.div
                key="checking"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="mt-5"
              >
                <CompareScan before={c.cover_image_url ?? afterPreview} after={afterPreview} />
                <p className="mt-4 text-center text-body font-semibold text-ink">
                  Comparing the two photos…
                </p>
              </motion.div>
            ) : outcome ? (
              <motion.div
                key="outcome"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease }}
                className="mt-5"
              >
                {c.cover_image_url && (
                  <BeforeAfter
                    before={c.cover_image_url}
                    after={outcome.after_image_url}
                    className="h-[180px]"
                  />
                )}
                <div
                  className={cn(
                    'mt-4 rounded-card border p-4',
                    outcome.verified ? 'border-primary bg-primary-tint' : 'border-line bg-surface',
                  )}
                >
                  <p className="flex items-center gap-2 text-body font-semibold text-ink">
                    {outcome.verified ? (
                      <>
                        <Check size={20} weight="bold" className="text-primary" aria-hidden /> Checked
                        and marked as fixed
                      </>
                    ) : (
                      <>
                        <WarningCircle size={20} weight="fill" className="text-danger" aria-hidden /> The
                        problem is still visible
                      </>
                    )}
                  </p>
                  <p className="mt-1.5 text-small text-ink2">{outcome.ai_notes}</p>
                </div>

                <div className="mt-4 space-y-3">
                  {outcome.verified ? (
                    <Button onClick={() => setResolveOpen(false)}>Done</Button>
                  ) : (
                    <>
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setOutcome(null)
                          setAfterPreview(null)
                          fileRef.current?.click()
                        }}
                      >
                        <Camera size={20} aria-hidden /> Try another photo
                      </Button>
                      <Button variant="danger" loading={busy === 'override'} onClick={override}>
                        Mark as fixed anyway
                      </Button>
                    </>
                  )}
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </Sheet>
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
