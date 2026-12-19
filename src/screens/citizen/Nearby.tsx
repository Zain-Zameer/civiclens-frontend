import {
  ArrowRight,
  Bell,
  CircleNotch,
  Crosshair,
  HandsClapping,
  ImageSquare,
  Users,
  WarningCircle,
} from '@phosphor-icons/react'
import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'

import { FilterChips, InlineError, ScreenHeader } from '@/components/citizen/blocks'
import { backProblem } from '@/components/citizen/messages'
import { StatusBadge } from '@/components/citizen/ReportRow'
import { EmptyNearbyIllustration } from '@/components/illustrations'
import { ComplaintsMap } from '@/components/MapView'
import { ComplaintSeverity } from '@/components/severity'
import { Sheet } from '@/components/Sheet'
import { Screen } from '@/components/shell'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { useComplaintReports, useComplaints, useRealtime } from '@/lib/queries'
import { useAuth } from '@/lib/store'
import type { Complaint } from '@/lib/types'
import { CATEGORY, haptic, reference, shortAddress, timeAgo } from '@/lib/ui'
import { distanceM, prettyDistance, useMyLocation } from '@/lib/useLocation'

/* Map, redesign v2 (target.md §4, Reference B map): the same header and
   chips as the other tabs, the map in one large rounded pane with floating
   controls, and a white sheet for the tapped report. */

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
    <Screen scroll={false} className="bg-background">
      <ScreenHeader title="Map" subtitle={subtitle} docTitle="Map" />

      <div className="pb-3">
        <FilterChips label="Show" options={LENSES} value={lens} onChange={setLens} />
      </div>

      <div className="relative mx-2 mb-2 min-h-0 flex-1 overflow-hidden rounded-xl bg-muted">
        <div className="map-quiet absolute inset-0">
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
              className="mx-auto flex w-fit items-center gap-2 rounded-full bg-card px-4 py-2.5 text-callout font-medium text-foreground shadow-float"
            >
              <CircleNotch size={18} className="animate-spin" aria-hidden />
              Loading reports…
            </p>
          ) : complaints.isError ? (
            <div className="pointer-events-auto rounded-lg shadow-float">
              <InlineError
                title="Couldn't load reports"
                body="The map is empty because the reports didn't load, not because there are none."
                onRetry={() => void complaints.refetch()}
                retrying={complaints.isFetching}
              />
            </div>
          ) : visible.length === 0 ? (
            <div
              role="status"
              className="mx-auto flex w-full max-w-[18rem] flex-col items-center rounded-lg bg-card px-4 pb-4 pt-2 text-center shadow-float"
            >
              <EmptyNearbyIllustration className="max-w-[13rem]" />
              <p className="mt-1 text-callout text-foreground">{EMPTY[lens]}</p>
            </div>
          ) : null}
        </div>

        <Button
          variant="outline"
          size="icon"
          aria-label="Centre the map on me"
          onClick={() => {
            haptic(10)
            setRecenter([position.lat, position.lng])
            if (!precise) toast.info('Using the last place we knew')
          }}
          className="absolute bottom-4 right-4 z-raised size-12 border-0 shadow-float"
        >
          <Crosshair size={22} aria-hidden />
        </Button>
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

  const busy = voting || backers.isLoading
  const canBack = open && !mine

  const footer = c ? (
    <div className="space-y-2">
      {error && (
        <p role="alert" className="flex items-start gap-2 text-callout text-destructive">
          <WarningCircle size={18} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
          {error}
        </p>
      )}
      {canBack && (
        <Button className="w-full" onClick={backThis} disabled={busy} aria-busy={busy}>
          {busy ? (
            <CircleNotch size={20} className="animate-spin" aria-hidden />
          ) : (
            <HandsClapping size={20} aria-hidden />
          )}
          I see this too
        </Button>
      )}
      <Button asChild variant={canBack ? 'outline' : 'default'} className="w-full">
        <Link to={`/app/complaint/${c.id}`} onClick={onClose}>
          Open the full report <ArrowRight size={18} aria-hidden />
        </Link>
      </Button>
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
        <div className="space-y-4 px-screen pb-4 pt-1">
          <div className="flex gap-3">
            <div className="size-[4.5rem] shrink-0 overflow-hidden rounded-md bg-muted">
              {c.cover_image_url ? (
                <img
                  src={c.cover_image_url}
                  alt={`Photo of the ${CATEGORY[c.category].label.toLowerCase()}`}
                  className="size-full object-cover"
                />
              ) : (
                <span className="grid size-full place-items-center text-muted-foreground">
                  <ImageSquare size={24} aria-hidden />
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={c.status} />
                <span className="num text-caption text-muted-foreground">{reference(c.id)}</span>
              </div>
              <ComplaintSeverity value={c.final_severity} showLevel />
              <p className="flex flex-wrap items-center gap-x-1.5 text-caption text-muted-foreground">
                <span>{prettyDistance(distanceM(position, { lat: c.lat, lng: c.lng }))}</span>
                <span aria-hidden>·</span>
                <span>{timeAgo(c.created_at)}</span>
                <span aria-hidden>·</span>
                <span className="inline-flex items-center gap-1">
                  <Users size={14} aria-hidden />
                  <span className="num">{c.report_count}</span> {c.report_count === 1 ? 'person' : 'people'}
                </span>
              </p>
            </div>
          </div>

          {c.ai_summary && <p className="rounded-md bg-muted p-3 text-callout text-foreground">{c.ai_summary}</p>}

          {open && mine && (
            <p className="flex items-start gap-3 rounded-md bg-accent/25 p-3 text-callout text-foreground">
              <Bell size={18} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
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
