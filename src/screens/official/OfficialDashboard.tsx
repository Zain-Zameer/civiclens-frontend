import { FunnelSimple, MapTrifold, SlidersHorizontal } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { EmptyState } from '@/components/bits'
import { InlineError, ScreenHeader } from '@/components/citizen/blocks'
import { ComplaintCard } from '@/components/ComplaintCard'
import { EmptyReportsIllustration } from '@/components/illustrations'
import { ComplaintsMap } from '@/components/MapView'
import {
  FilterSheet,
  SEVERITY_FLOORS,
  STATUS_FILTERS,
  statusFilterLabel,
  useQueueFilters,
} from '@/components/official/QueueFilters'
import { QueueSummary, QueueSummarySkeleton } from '@/components/official/QueueSummary'
import { PillToggle } from '@/components/official/ui'
import { Screen, Staggered } from '@/components/shell'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useComplaints, useDepartments, useRealtime } from '@/lib/queries'
import { useAuth } from '@/lib/store'
import type { Complaint } from '@/lib/types'
import { CATEGORY, dur, easeMove, haptic, sev, shortAddress } from '@/lib/ui'
import { lastKnown } from '@/lib/useLocation'
import { cn } from '@/lib/utils'

/* Operations queue, redesign v2: the citizen system (header, white cards,
   ink/white pills) applied to the officer's ranked list. Only the view
   changed; ranking, filters and realtime are as before. */

/** Cards that animate in; the rest render at once (DESIGN.md: stagger caps at 6). */
const STAGGER_CAP = 6

/**
 * The operations queue. The whole page scrolls; only the filter row sticks, so
 * the ranked list gets the screen. Filters live in the URL, so they survive
 * opening a report and coming back.
 */
export function OfficialDashboard() {
  const navigate = useNavigate()
  const { fullName } = useAuth()
  const complaints = useComplaints()
  const departments = useDepartments()
  const f = useQueueFilters()
  const [filtersOpen, setFiltersOpen] = useState(false)
  const seen = useRef<Set<string>>(new Set())

  useRealtime(['complaints', 'status_events'], (change) => {
    if (change.table !== 'complaints' || change.eventType !== 'INSERT') return
    const row = change.new as unknown as Complaint
    if (!row?.id || seen.current.has(row.id)) return
    seen.current.add(row.id)
    haptic(10)
    const s = sev(row.final_severity)
    toast(`New report: ${CATEGORY[row.category]?.short ?? 'problem'}`, {
      description: `${shortAddress(row.address)} · how serious ${s.level} of 5, ${s.label}`,
      action: { label: 'View', onClick: () => navigate(`/official/complaint/${row.id}`) },
    })
  })

  const all = useMemo(() => complaints.data ?? [], [complaints.data])
  const teams = departments.data ?? []
  const teamName = f.team ? (teams.find((d) => d.id === f.team)?.name ?? 'One team') : null
  const sevName = SEVERITY_FLOORS.find((s) => s.value === f.minSeverity && s.value)?.label ?? null

  const filtered = useMemo(() => {
    let rows = [...all]
    if (f.status === 'open') rows = rows.filter((c) => c.status !== 'resolved' && c.status !== 'rejected')
    else if (f.status !== 'all') rows = rows.filter((c) => c.status === f.status)
    if (f.team) rows = rows.filter((c) => c.department_id === f.team)
    if (f.minSeverity) rows = rows.filter((c) => c.final_severity >= f.minSeverity)
    return rows.sort(
      (a, b) => b.priority_score - a.priority_score || +new Date(b.created_at) - +new Date(a.created_at),
    )
  }, [all, f.status, f.team, f.minSeverity])

  const ids = filtered.map((c) => c.id).join(',')
  const dataCenter = useMemo<[number, number] | null>(() => {
    if (!filtered.length) return null
    const lat = filtered.reduce((s, c) => s + c.lat, 0) / filtered.length
    const lng = filtered.reduce((s, c) => s + c.lng, 0) / filtered.length
    return [Number(lat.toFixed(4)), Number(lng.toFixed(4))]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids])

  const stuck = useStuck()
  const loading = complaints.isPending
  const failed = complaints.isError && !complaints.data
  const staleError = complaints.isError && !!complaints.data
  const filterKey = `${f.status}|${f.team}|${f.minSeverity}`

  return (
    <Screen className="bg-background">
      <ScreenHeader
        title="Operations"
        subtitle={fullName || 'City operations'}
        docTitle="Operations"
        right={
          !failed && (
            <Button
              variant={f.showMap ? 'default' : 'outline'}
              size="icon"
              aria-label={f.showMap ? 'Hide the map' : 'Show the map'}
              aria-pressed={f.showMap}
              onClick={() => f.setShowMap(!f.showMap)}
            >
              <MapTrifold size={22} weight={f.showMap ? 'fill' : 'regular'} aria-hidden />
            </Button>
          )
        }
      />

      {failed ? (
        /* a failed load must never read as "the queue is clear" */
        <div className="my-auto px-screen pb-10">
          <InlineError
            title="Couldn't load the queue"
            body="The reports did not arrive, so this is not an empty queue. Check your connection and try again."
            onRetry={() => void complaints.refetch()}
            retrying={complaints.isFetching}
          />
        </div>
      ) : loading ? (
        <div role="status" aria-label="Loading the queue" className="space-y-4 px-screen pb-8">
          <QueueSummarySkeleton />
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-24 w-full rounded-lg bg-card" />
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="px-screen">
            <QueueSummary all={all} />
          </div>

          {/* the map: collapsible, inside the page scroll so it never steals the queue's space */}
          <AnimatePresence initial={false}>
            {f.showMap && (
              <motion.div
                key="map"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: dur.slow, ease: easeMove }}
                className="overflow-hidden"
              >
                <div className="px-screen pt-3">
                  {/* the box keeps its aspect ratio from the first frame, so Leaflet
                      measures the right size even while the panel opens */}
                  <div className="rounded-lg bg-card p-1.5">
                    <div className="map-quiet aspect-wide overflow-hidden rounded-md bg-muted">
                      <ComplaintsMap
                        complaints={filtered}
                        center={dataCenter ?? [lastKnown().lat, lastKnown().lng]}
                        zoom={14}
                        recenterTo={dataCenter}
                        onSelect={(c) => navigate(`/official/complaint/${c.id}`)}
                        className="size-full"
                      />
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* sentinel: when it scrolls away, the filter row is stuck */}
          <div ref={stuck.ref} aria-hidden className="h-4" />

          <div
            className={cn(
              'sticky-notch sticky z-sticky bg-background pb-3 pt-2 transition-shadow duration-fast ease-out',
              stuck.on && 'shadow-float',
            )}
          >
            {stuck.on && <div aria-hidden className="notch-cover absolute inset-x-0 bottom-full bg-background" />}
            <div className="flex items-center">
              <div className="shrink-0 pl-screen pr-2">
                <Button variant="outline" className="h-10 px-4 text-callout" onClick={() => setFiltersOpen(true)}>
                  <SlidersHorizontal size={18} aria-hidden />
                  Filters
                  {f.extraCount > 0 && (
                    <span className="num grid min-w-6 place-items-center rounded-full bg-primary px-1.5 py-0.5 text-caption text-primary-foreground">
                      {f.extraCount}
                      <span className="sr-only"> active</span>
                    </span>
                  )}
                </Button>
              </div>
              <span aria-hidden className="h-6 w-px shrink-0 bg-border" />
              {/* scrolls sideways; the last chip is cut at the edge, which shows there is more */}
              <div
                role="group"
                aria-label="Status"
                className="flex min-w-0 flex-1 snap-x gap-2 overflow-x-auto scroll-px-3 pl-2 pr-screen no-scrollbar"
              >
                {STATUS_FILTERS.map((s) => (
                  <PillToggle key={s} active={f.status === s} onClick={() => f.setStatus(s)} className="snap-start">
                    {statusFilterLabel(s)}
                  </PillToggle>
                ))}
              </div>
            </div>
          </div>

          <section aria-labelledby="queue-heading" className="flex-1 px-screen pb-8 pt-1">
            <h2 id="queue-heading" className="sr-only">
              Queue
            </h2>
            <div className="mb-3 flex min-h-tap flex-wrap items-center gap-x-3 gap-y-1">
              <p role="status" aria-live="polite" className="min-w-0 flex-1 text-callout text-muted-foreground">
                <span className="num font-semibold text-foreground">{filtered.length}</span>{' '}
                {filtered.length === 1 ? 'report' : 'reports'}
                {f.status !== 'all' && <> · {statusFilterLabel(f.status).toLowerCase()}</>}
                {teamName && <> · {teamName}</>}
                {sevName && <> · {sevName.toLowerCase()}</>}
                {filtered.length > 1 && <> · most urgent first</>}
              </p>
              {f.extraCount > 0 && (
                <Button variant="link" className="text-callout" onClick={f.clearExtra}>
                  Clear filters
                </Button>
              )}
            </div>

            {staleError && (
              <div className="mb-3">
                <InlineError
                  title="Couldn't refresh the queue"
                  body="Showing the last list we loaded. New reports may be missing."
                  onRetry={() => void complaints.refetch()}
                  retrying={complaints.isFetching}
                />
              </div>
            )}

            {filtered.length === 0 ? (
              <QueueEmpty
                total={all.length}
                filtered={f.extraCount > 0 || (f.status !== 'open' && f.status !== 'all')}
                onClear={f.clearAll}
              />
            ) : (
              <>
                <Staggered key={filterKey} className="space-y-3">
                  {filtered.slice(0, STAGGER_CAP).map((c, i) => (
                    <ComplaintCard key={c.id} complaint={c} rank={i + 1} urgentRail to={`/official/complaint/${c.id}`} />
                  ))}
                </Staggered>
                {filtered.length > STAGGER_CAP && (
                  <div className="mt-3 space-y-3">
                    {filtered.slice(STAGGER_CAP).map((c, i) => (
                      <ComplaintCard
                        key={c.id}
                        complaint={c}
                        rank={i + STAGGER_CAP + 1}
                        urgentRail
                        to={`/official/complaint/${c.id}`}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        </>
      )}

      <FilterSheet
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        departments={teams}
        departmentsState={departments.isPending ? 'loading' : departments.isError && !departments.data ? 'error' : 'ready'}
        onRetryDepartments={() => void departments.refetch()}
        team={f.team}
        onTeam={f.setTeam}
        minSeverity={f.minSeverity}
        onMinSeverity={f.setMinSeverity}
        matching={filtered.length}
        onClear={f.clearExtra}
      />
    </Screen>
  )
}

/* ------------------------------------------------------------ helpers */

function QueueEmpty({ total, filtered, onClear }: { total: number; filtered: boolean; onClear: () => void }) {
  if (total === 0) {
    return (
      <EmptyState
        illustration={<EmptyReportsIllustration />}
        title="No reports yet"
        body="When residents send a report, it lands here, ranked by how urgent it is."
      />
    )
  }
  if (filtered) {
    return (
      <Card>
        <EmptyState
          icon={<FunnelSimple size={28} aria-hidden />}
          title="Nothing matches these filters"
          body={`There are ${total} reports in total. Widen the filters to see them.`}
          action={
            <Button variant="outline" className="w-full" onClick={onClear}>
              Clear filters
            </Button>
          }
        />
      </Card>
    )
  }
  return (
    <EmptyState
      illustration={<EmptyReportsIllustration />}
      title="The queue is clear"
      body="Every report has been fixed or closed. New ones appear here the moment they arrive."
    />
  )
}

/** True once the sentinel has scrolled out of view, i.e. the sticky row is stuck. */
function useStuck() {
  const [el, setEl] = useState<HTMLDivElement | null>(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setOn(!e.isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [el])
  return { ref: setEl, on }
}
