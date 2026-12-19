import { ArrowRight, Bell, CircleNotch, Crosshair, HandsClapping, ImageSquare, MapPin, WarningCircle } from '@phosphor-icons/react'
import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'

import { Button, Chip, ErrorState, SeverityMeter, StatusTag } from '../../components/bits'
import { backProblem } from '../../components/citizen/messages'
import { StatusNotifier } from '../../components/citizen/StatusNotifier'
import { ComplaintsMap } from '../../components/MapView'
import { Sheet } from '../../components/Sheet'
import { AppBar, Screen } from '../../components/shell'
import { api } from '../../lib/api'
import { useComplaintReports, useComplaints, useRealtime } from '../../lib/queries'
import { useAuth } from '../../lib/store'
import type { Complaint } from '../../lib/types'
import { distanceM, prettyDistance, useMyLocation } from '../../lib/useLocation'
import { CATEGORY, haptic, reference, shortAddress, timeAgo } from '../../lib/ui'

/** The same three filters, in the same order, as My reports. */
type Lens = 'all' | 'open' | 'fixed'
const LENSES: [Lens, string][] = [
  ['all', 'All'],
  ['open', 'Open'],
  ['fixed', 'Fixed'],
]
const EMPTY: Record<Lens, string> = {
  all: 'No reports on the map yet. Tap Report to add the first one.',
  open: 'Nothing open right now. Every report has been fixed or closed.',
  fixed: 'Nothing fixed yet. Fixed reports show here with a check mark.',
}

export function Nearby() {
  const { position, precise } = useMyLocation()
  const complaints = useComplaints()
  const [lens, setLens] = useState<Lens>('open')
  const [selected, setSelected] = useState<Complaint | null>(null)
  const [recenter, setRecenter] = useState<[number, number] | null>(null)
  useRealtime(['complaints'])

  const visible = useMemo(() => {
    const rows = complaints.data ?? []
    if (lens === 'open') return rows.filter((c) => !['resolved', 'rejected'].includes(c.status))
    if (lens === 'fixed') return rows.filter((c) => c.status === 'resolved')
    return rows
  }, [complaints.data, lens])

  const subtitle = complaints.isLoading
    ? 'Loading reports…'
    : complaints.isError
      ? 'Reports could not load'
      : `${visible.length} ${lens === 'all' ? '' : lens + ' '}${visible.length === 1 ? 'report' : 'reports'} shown`

  return (
    <Screen scroll={false}>
      <StatusNotifier />
      <AppBar title="Map" subtitle={subtitle} />

      <div role="group" aria-label="Show" className="flex gap-2 overflow-x-auto px-screen pb-3 no-scrollbar">
        {LENSES.map(([key, label]) => (
          <Chip
            key={key}
            active={lens === key}
            onClick={() => {
              haptic(6)
              setLens(key)
            }}
          >
            {label}
          </Chip>
        ))}
      </div>

      <div className="relative min-h-0 flex-1 border-t border-line">
        <div className="absolute inset-0">
          <ComplaintsMap
            complaints={visible}
            center={[position.lat, position.lng]}
            recenterTo={recenter}
            onSelect={setSelected}
            className="size-full"
          />
        </div>

        {/* state banners float over the map, which stays usable underneath */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-raised p-3">
          {complaints.isLoading ? (
            <p
              role="status"
              className="mx-auto flex w-fit items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-label text-ink shadow-raised"
            >
              <CircleNotch size={18} className="animate-spin text-primary" aria-hidden />
              Loading reports…
            </p>
          ) : complaints.isError ? (
            <div className="pointer-events-auto">
              <ErrorState
                compact
                className="shadow-raised"
                title="Couldn't load reports"
                body="The map is empty because the reports didn't load, not because there are none."
                onRetry={() => void complaints.refetch()}
                retrying={complaints.isFetching}
              />
            </div>
          ) : visible.length === 0 ? (
            <p
              role="status"
              className="mx-auto flex w-fit max-w-full items-start gap-2 rounded-card border border-line bg-surface px-4 py-3 text-small text-ink shadow-raised"
            >
              <MapPin size={18} className="mt-0.5 shrink-0 text-ink2" aria-hidden />
              {EMPTY[lens]}
            </p>
          ) : null}
        </div>

        <button
          type="button"
          aria-label="Centre the map on me"
          onClick={() => {
            haptic(10)
            setRecenter([position.lat, position.lng])
            if (!precise) toast.info('Using the last place we knew')
          }}
          className="absolute bottom-8 right-4 z-raised grid size-12 place-items-center rounded-full border border-line bg-surface text-primary shadow-raised press focus-ring"
        >
          <Crosshair size={22} aria-hidden />
        </button>
      </div>

      <ReportSheet
        complaint={selected}
        position={position}
        onClose={() => setSelected(null)}
        onUpdated={(c) => {
          setSelected(c)
          void complaints.refetch()
        }}
      />
    </Screen>
  )
}

/* ----------------------------------------------------------- the sheet */

function ReportSheet({
  complaint,
  position,
  onClose,
  onUpdated,
}: {
  complaint: Complaint | null
  position: { lat: number; lng: number }
  onClose: () => void
  onUpdated: (c: Complaint) => void
}) {
  const userId = useAuth((s) => s.user?.id)
  const backers = useComplaintReports(complaint?.id)
  const [voting, setVoting] = useState(false)
  const [backedId, setBackedId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // keep the last report on screen while the sheet slides away
  const last = useRef(complaint)
  if (complaint) last.current = complaint
  const c = complaint ?? last.current
  const open = !!c && c.status !== 'resolved' && c.status !== 'rejected'
  const mine = !!c && (backedId === c.id || (backers.data ?? []).some((r) => r.user_id === userId))

  const backThis = async () => {
    if (!c || voting) return
    setVoting(true)
    setError(null)
    try {
      const res = await api.upvote(c.id)
      haptic(10)
      if (res.already) setBackedId(c.id)
      else if (res.closed) toast.info('This report is already closed')
      else {
        setBackedId(c.id)
        toast.success('Added. Thank you.')
        onUpdated(res.complaint)
      }
    } catch (e) {
      setError(backProblem(e))
    } finally {
      setVoting(false)
    }
  }

  const footer = c ? (
    <div className="space-y-2">
      {error && (
        <p role="alert" className="flex items-start gap-2 text-small text-danger">
          <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
          {error}
        </p>
      )}
      {open && !mine && (
        <Button
          loading={voting || backers.isLoading}
          onClick={backThis}
          icon={<HandsClapping size={20} aria-hidden />}
        >
          I see this too
        </Button>
      )}
      <Link
        to={`/app/complaint/${c.id}`}
        onClick={onClose}
        className={
          open && !mine
            ? 'inline-flex min-h-control-sm w-full items-center justify-center gap-2 rounded-input px-4 text-label text-ink press focus-ring hover:bg-fill'
            : 'inline-flex min-h-control w-full items-center justify-center gap-2 rounded-input bg-primary px-5 text-body font-semibold text-on-primary press focus-ring hover:bg-primary-hover'
        }
      >
        Open the full report <ArrowRight size={18} aria-hidden />
      </Link>
    </div>
  ) : undefined

  return (
    <Sheet
      open={!!complaint}
      onOpenChange={(o) => {
        if (!o) {
          setError(null)
          onClose()
        }
      }}
      title={c ? CATEGORY[c.category].label : 'Report'}
      description={c ? shortAddress(c.address) : undefined}
      footer={footer}
    >
      {c && (
        <div className="space-y-4 px-screen pb-4">
          <div className="flex gap-3">
            <div className="size-thumb shrink-0 overflow-hidden rounded-input border border-line bg-fill">
              {c.cover_image_url ? (
                <img
                  src={c.cover_image_url}
                  alt={`Photo of the ${CATEGORY[c.category].label.toLowerCase()}`}
                  className="size-full object-cover"
                />
              ) : (
                <span className="grid size-full place-items-center text-muted">
                  <ImageSquare size={24} aria-hidden />
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <StatusTag status={c.status} />
                <span className="num text-tiny text-ink2">{reference(c.id)}</span>
              </div>
              <SeverityMeter value={c.final_severity} />
              <p className="text-tiny text-ink2">
                {prettyDistance(distanceM(position, { lat: c.lat, lng: c.lng }))} · {timeAgo(c.created_at)} ·{' '}
                <span className="num">{c.report_count}</span> {c.report_count === 1 ? 'person' : 'people'}
              </p>
            </div>
          </div>

          {c.ai_summary && <p className="rounded-input bg-fill p-3 text-small text-ink2">{c.ai_summary}</p>}

          {open && mine && (
            <p className="flex items-start gap-2 text-small text-ink">
              <Bell size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden />
              <span>
                <span className="font-semibold">You’re following this report.</span> We’ll tell you when it
                changes.
              </span>
            </p>
          )}
        </div>
      )}
    </Sheet>
  )
}
