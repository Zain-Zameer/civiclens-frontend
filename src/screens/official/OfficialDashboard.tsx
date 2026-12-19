import { CheckCircle, MapTrifold, SignOut, VideoCamera } from '@phosphor-icons/react'
import { AnimatePresence, motion } from 'framer-motion'
import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { Chip, EmptyState, IconButton, SkeletonCard, StatCard } from '../../components/bits'
import { ComplaintCard } from '../../components/ComplaintCard'
import { ComplaintsMap } from '../../components/MapView'
import { AppBar, Staggered } from '../../components/shell'
import { useComplaints, useDepartments, useRealtime } from '../../lib/queries'
import { useAuth } from '../../lib/store'
import { lastKnown } from '../../lib/useLocation'
import { CATEGORY, cn, ease, haptic, shortAddress } from '../../lib/ui'
import type { Complaint, Status } from '../../lib/types'

const STATUS_FILTERS: (Status | 'open' | 'all')[] = [
  'open',
  'submitted',
  'verified',
  'assigned',
  'in_progress',
  'resolved',
  'all',
]
const STATUS_LABEL: Record<string, string> = {
  open: 'Open',
  all: 'Everything',
  submitted: 'New',
  verified: 'Checked',
  assigned: 'Assigned',
  in_progress: 'Being fixed',
  resolved: 'Fixed',
}

export function OfficialDashboard() {
  const navigate = useNavigate()
  const { fullName, signOut } = useAuth()
  const complaints = useComplaints()
  const departments = useDepartments()
  const [status, setStatus] = useState<Status | 'open' | 'all'>('open')
  const [dept, setDept] = useState<string | null>(null)
  const [minSeverity, setMinSeverity] = useState(0)
  const [showMap, setShowMap] = useState(true)
  const seen = useRef<Set<string>>(new Set())

  useRealtime(['complaints', 'status_events'], (change) => {
    if (change.table !== 'complaints' || change.eventType !== 'INSERT') return
    const row = change.new as unknown as Complaint
    if (!row?.id || seen.current.has(row.id)) return
    seen.current.add(row.id)
    haptic(10)
    toast(`New ${CATEGORY[row.category]?.short.toLowerCase() ?? ''} report`, {
      description: `${shortAddress(row.address)} · how serious: ${row.final_severity} of 5`,
    })
  })

  const all = complaints.data ?? []

  const filtered = useMemo(() => {
    let rows = [...all]
    if (status === 'open') rows = rows.filter((c) => !['resolved', 'rejected'].includes(c.status))
    else if (status !== 'all') rows = rows.filter((c) => c.status === status)
    if (dept) rows = rows.filter((c) => c.department_id === dept)
    if (minSeverity) rows = rows.filter((c) => c.final_severity >= minSeverity)
    return rows.sort(
      (a, b) => b.priority_score - a.priority_score || +new Date(b.created_at) - +new Date(a.created_at),
    )
  }, [all, status, dept, minSeverity])

  const stats = useMemo(() => {
    const open = all.filter((c) => !['resolved', 'rejected'].includes(c.status))
    const weekAgo = Date.now() - 7 * 86_400_000
    const fixedWeek = all.filter((c) => c.resolved_at && new Date(c.resolved_at).getTime() >= weekAgo)
    const fixed = all.filter((c) => c.resolved_at)
    const avgHours = fixed.length
      ? fixed.reduce(
          (s, c) =>
            s + (new Date(c.resolved_at!).getTime() - new Date(c.created_at).getTime()) / 3_600_000,
          0,
        ) / fixed.length
      : 0
    const avg = !fixed.length
      ? '—'
      : avgHours < 1
        ? `${Math.max(1, Math.round(avgHours * 60))}m`
        : avgHours < 48
          ? `${avgHours.toFixed(1)}h`
          : `${Math.round(avgHours / 24)}d`
    return {
      open: open.length,
      fixedWeek: fixedWeek.length,
      avg,
      urgent: open.filter((c) => c.final_severity >= 5).length,
    }
  }, [all])

  const dataCenter = useMemo<[number, number] | null>(() => {
    if (!filtered.length) return null
    const lat = filtered.reduce((s, c) => s + c.lat, 0) / filtered.length
    const lng = filtered.reduce((s, c) => s + c.lng, 0) / filtered.length
    return [Number(lat.toFixed(4)), Number(lng.toFixed(4))]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered.map((c) => c.id).join(',')])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <AppBar
        title="Operations"
        subtitle={fullName || 'City operations'}
        right={
          <div className="flex">
            {/* the live watch: the alerts and reminders land with this officer */}
            <IconButton label="Live watch" onClick={() => navigate('/official/watch')}>
              <VideoCamera size={22} />
            </IconButton>
            <IconButton
              label={showMap ? 'Hide the map' : 'Show the map'}
              onClick={() => setShowMap((m) => !m)}
            >
              <MapTrifold size={22} weight={showMap ? 'fill' : 'regular'} className={showMap ? 'text-primary' : ''} />
            </IconButton>
            <IconButton
              label="Log out"
              onClick={async () => {
                await signOut()
                navigate('/login', { replace: true })
              }}
            >
              <SignOut size={22} />
            </IconButton>
          </div>
        }
      />

      <div className="grid shrink-0 grid-cols-4 gap-2 px-screen pb-4">
        <StatCard label="Open" value={stats.open} />
        <StatCard label="Fixed 7d" value={stats.fixedWeek} />
        <StatCard label="Avg fix" value={stats.avg} />
        <StatCard
          label="Urgent"
          value={stats.urgent}
          tone={stats.urgent ? 'rgb(var(--sev-5))' : undefined}
        />
      </div>

      <AnimatePresence initial={false}>
        {showMap && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 180, opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease }}
            className="mx-screen shrink-0 overflow-hidden rounded-card border border-line"
          >
            <ComplaintsMap
              complaints={filtered}
              center={dataCenter ?? [lastKnown().lat, lastKnown().lng]}
              zoom={14}
              recenterTo={dataCenter}
              onSelect={(c) => navigate(`/official/complaint/${c.id}`)}
              className="h-full w-full"
            />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="shrink-0 space-y-2 px-screen pb-3 pt-4">
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {STATUS_FILTERS.map((s) => (
            <Chip key={s} active={status === s} onClick={() => setStatus(s)}>
              {STATUS_LABEL[s]}
            </Chip>
          ))}
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          <Chip active={!dept} onClick={() => setDept(null)}>
            All teams
          </Chip>
          {(departments.data ?? []).map((d) => (
            <Chip key={d.id} active={dept === d.id} onClick={() => setDept(d.id)}>
              {d.name.split(' ')[0]}
            </Chip>
          ))}
          {[3, 4, 5].map((n) => (
            <Chip
              key={n}
              active={minSeverity === n}
              onClick={() => setMinSeverity(minSeverity === n ? 0 : n)}
            >
              {n}+ serious
            </Chip>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-screen pb-8 no-scrollbar">
        <p className="mb-3 text-small text-ink2">
          Most urgent first · <span className="num">{filtered.length}</span>
        </p>

        {complaints.isLoading ? (
          <div className="space-y-3">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<CheckCircle size={30} aria-hidden />}
            title="Nothing in the queue"
            body="Nothing matches these filters. New reports appear here as soon as residents send them."
          />
        ) : (
          <Staggered className="space-y-3">
            {filtered.map((c, i) => (
              <div key={c.id} className="relative">
                <span
                  className={cn(
                    'num absolute -left-0.5 -top-1.5 z-10 grid h-6 min-w-[24px] place-items-center rounded-full px-1.5 text-tiny font-semibold text-white',
                  )}
                  style={{ background: 'rgb(var(--text))' }}
                  aria-hidden
                >
                  {i + 1}
                </span>
                <ComplaintCard complaint={c} to={`/official/complaint/${c.id}`} urgentRail />
              </div>
            ))}
          </Staggered>
        )}
      </div>
    </div>
  )
}
