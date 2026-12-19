import { useSearchParams } from 'react-router-dom'

import { SEVERITY, STATUS_META } from '../../lib/ui'
import type { Department, Status } from '../../lib/types'
import { InlineError } from '../citizen/blocks'
import { SeverityIcon } from '../bits'
import { Sheet } from '../Sheet'
import { Button } from '../ui/button'
import { Skeleton } from '../ui/skeleton'
import { PillToggle } from './ui'

/* ----------------------------------------------------------- the model */

export type StatusFilter = Status | 'open' | 'all'

export const STATUS_FILTERS: StatusFilter[] = [
  'open',
  'submitted',
  'verified',
  'assigned',
  'in_progress',
  'resolved',
  'all',
]

/** Same words as the status tags on the cards, so a chip and a tag always match. */
export function statusFilterLabel(s: StatusFilter): string {
  if (s === 'open') return 'Open'
  if (s === 'all') return 'All'
  return STATUS_META[s].label
}

export const SEVERITY_FLOORS = [
  { value: 0, label: 'Any level' },
  { value: 3, label: `${SEVERITY[3].label} and up` },
  { value: 4, label: `${SEVERITY[4].label} and up` },
  { value: 5, label: `${SEVERITY[5].label} only` },
] as const

/**
 * Queue filters live in the URL (?status=…&team=…&sev=…&map=1), so they
 * survive opening a report and coming back, a reload, and a shared link.
 * Defaults are left out of the URL to keep it clean.
 */
export function useQueueFilters() {
  const [params, setParams] = useSearchParams()

  const rawStatus = params.get('status') as StatusFilter | null
  const status: StatusFilter = rawStatus && STATUS_FILTERS.includes(rawStatus) ? rawStatus : 'open'
  const team = params.get('team')
  const rawSev = Number(params.get('sev') ?? 0)
  const minSeverity = [3, 4, 5].includes(rawSev) ? rawSev : 0
  const showMap = params.get('map') === '1'

  const update = (patch: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [k, v] of Object.entries(patch)) {
          if (v === null || v === '') next.delete(k)
          else next.set(k, v)
        }
        return next
      },
      { replace: true },
    )

  return {
    status,
    team,
    minSeverity,
    showMap,
    /** filters other than status, for the count on the Filters button */
    extraCount: (team ? 1 : 0) + (minSeverity ? 1 : 0),
    setStatus: (s: StatusFilter) => update({ status: s === 'open' ? null : s }),
    setTeam: (id: string | null) => update({ team: id }),
    setMinSeverity: (n: number) => update({ sev: n ? String(n) : null }),
    setShowMap: (on: boolean) => update({ map: on ? '1' : null }),
    clearExtra: () => update({ team: null, sev: null }),
    clearAll: () => update({ team: null, sev: null, status: null }),
  }
}

/* ----------------------------------------------------------- the sheet */

/**
 * Team and seriousness, in a sheet: full team names wrap instead of being cut
 * to one word, and the sticky row above the queue stays a single line.
 * Choices apply at once; the footer button says how many reports match.
 */
export function FilterSheet({
  open,
  onOpenChange,
  departments,
  departmentsState,
  onRetryDepartments,
  team,
  onTeam,
  minSeverity,
  onMinSeverity,
  matching,
  onClear,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  departments: Department[]
  departmentsState: 'loading' | 'error' | 'ready'
  onRetryDepartments: () => void
  team: string | null
  onTeam: (id: string | null) => void
  minSeverity: number
  onMinSeverity: (n: number) => void
  matching: number
  onClear: () => void
}) {
  const any = !!team || !!minSeverity
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Filter the queue"
      footer={
        <div className="flex gap-3">
          {any && (
            <Button variant="outline" onClick={onClear}>
              Clear
            </Button>
          )}
          <Button onClick={() => onOpenChange(false)} className="flex-1">
            {matching === 0 ? 'No reports match' : `Show ${matching} ${matching === 1 ? 'report' : 'reports'}`}
          </Button>
        </div>
      }
    >
      <div className="space-y-6 px-screen pb-4 pt-2">
        <fieldset>
          <legend className="mb-3 text-headline text-foreground">Team</legend>
          {departmentsState === 'loading' ? (
            <div className="flex flex-wrap gap-2" role="status">
              <span className="sr-only">Loading teams…</span>
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-10 w-32 rounded-full" />
              ))}
            </div>
          ) : departmentsState === 'error' ? (
            <InlineError
              title="Couldn't load the teams"
              body="You can still filter by how serious a report is."
              onRetry={onRetryDepartments}
              retrying={false}
            />
          ) : (
            <div className="flex flex-wrap gap-2 rounded-lg bg-muted p-2">
              <PillToggle active={!team} onClick={() => onTeam(null)}>
                All teams
              </PillToggle>
              {departments.map((d) => (
                <PillToggle key={d.id} active={team === d.id} onClick={() => onTeam(team === d.id ? null : d.id)}>
                  {d.name}
                </PillToggle>
              ))}
            </div>
          )}
        </fieldset>

        <fieldset>
          <legend className="mb-3 text-headline text-foreground">How serious</legend>
          <div className="flex flex-wrap gap-2 rounded-lg bg-muted p-2">
            {SEVERITY_FLOORS.map((f) => (
              <PillToggle
                key={f.value}
                active={minSeverity === f.value}
                onClick={() => onMinSeverity(f.value)}
                icon={f.value ? <SeverityIcon value={f.value} size={16} /> : undefined}
              >
                {f.label}
              </PillToggle>
            ))}
          </div>
        </fieldset>
      </div>
    </Sheet>
  )
}
