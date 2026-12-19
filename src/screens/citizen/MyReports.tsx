import { ArrowsClockwise, Camera, ClipboardText } from '@phosphor-icons/react'
import { useMemo, useState } from 'react'

import {
  Button,
  Chip,
  EmptyState,
  ErrorState,
  IconButton,
  LinkButton,
  LoadingGroup,
  SkeletonCard,
} from '../../components/bits'
import { StatusNotifier } from '../../components/citizen/StatusNotifier'
import { ComplaintCard } from '../../components/ComplaintCard'
import { PullToRefresh } from '../../components/PullToRefresh'
import { AppBar, Screen, Staggered } from '../../components/shell'
import { useMyReports, useRealtime } from '../../lib/queries'
import { useAuth } from '../../lib/store'
import type { Status } from '../../lib/types'
import { cn, haptic } from '../../lib/ui'
import { useUpdates } from '../../lib/updates'

/** The same three filters, in the same order, as the Map tab. */
type Filter = 'all' | 'open' | 'fixed'
const FILTERS: [Filter, string][] = [
  ['all', 'All'],
  ['open', 'Open'],
  ['fixed', 'Fixed'],
]
const isOpen = (s: Status) => s !== 'resolved' && s !== 'rejected'

export function MyReports() {
  const { user } = useAuth()
  const [filter, setFilter] = useState<Filter>('all')
  const query = useMyReports(user?.id)
  const unread = useUpdates((s) => s.unread)
  useRealtime(['complaints', 'status_events'])

  const unique = useMemo(() => {
    const seen = new Set<string>()
    return (query.data ?? []).filter((r) => r.complaint && !seen.has(r.complaint_id) && seen.add(r.complaint_id))
  }, [query.data])

  const counts = useMemo(
    () => ({
      all: unique.length,
      open: unique.filter((r) => isOpen(r.complaint!.status)).length,
      fixed: unique.filter((r) => r.complaint!.status === 'resolved').length,
    }),
    [unique],
  )

  const rows =
    filter === 'open'
      ? unique.filter((r) => isOpen(r.complaint!.status))
      : filter === 'fixed'
        ? unique.filter((r) => r.complaint!.status === 'resolved')
        : unique

  const ready = query.isSuccess
  const refreshing = query.isFetching && !query.isLoading

  return (
    <Screen scroll={false}>
      <StatusNotifier />
      <AppBar
        title="My reports"
        large
        right={
          <IconButton label={refreshing ? 'Refreshing' : 'Refresh'} onClick={() => void query.refetch()}>
            <ArrowsClockwise size={22} className={cn(refreshing && 'animate-spin')} aria-hidden />
          </IconButton>
        }
      />

      <div role="group" aria-label="Show" className="flex gap-2 overflow-x-auto px-screen pb-3 no-scrollbar">
        {FILTERS.map(([key, label]) => (
          <Chip
            key={key}
            active={filter === key}
            onClick={() => {
              haptic(6)
              setFilter(key)
            }}
          >
            {label}
            {ready && <span className="num font-normal">{counts[key]}</span>}
          </Chip>
        ))}
      </div>
      <p role="status" className="sr-only">
        {ready ? `${rows.length} ${filter === 'all' ? '' : filter + ' '}${rows.length === 1 ? 'report' : 'reports'} shown` : ''}
      </p>

      <PullToRefresh onRefresh={() => query.refetch()}>
        <div className="px-screen pb-8 pt-1">
          {query.isLoading ? (
            <LoadingGroup label="Loading your reports" className="space-y-3">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </LoadingGroup>
          ) : query.isError ? (
            <ErrorState
              title="Couldn't load your reports"
              body="Your reports are safe. Check your connection and try again."
              onRetry={() => void query.refetch()}
              retrying={query.isFetching}
            />
          ) : rows.length === 0 ? (
            filter === 'all' ? (
              <EmptyState
                icon={<ClipboardText size={28} aria-hidden />}
                title="No reports yet"
                body="Next time you pass a pothole or a pile of rubbish, send it in. It takes about ten seconds."
                action={
                  <LinkButton to="/app/report" icon={<Camera size={20} aria-hidden />}>
                    Report a problem
                  </LinkButton>
                }
              />
            ) : (
              <EmptyState
                icon={<ClipboardText size={28} aria-hidden />}
                title={filter === 'open' ? 'Nothing open right now' : 'Nothing fixed yet'}
                body={
                  filter === 'open'
                    ? 'Every report you sent has been fixed or closed.'
                    : 'When the city fixes one of your reports, it shows here with a photo that proves it.'
                }
                action={
                  <Button variant="secondary" onClick={() => setFilter('all')}>
                    Show all reports
                  </Button>
                }
              />
            )
          ) : (
            <Staggered className="space-y-3" key={filter}>
              {rows.map((r) => (
                <ComplaintCard
                  key={r.id}
                  complaint={r.complaint!}
                  to={`/app/complaint/${r.complaint_id}`}
                  updated={!!unread[r.complaint_id]}
                  footer={
                    r.note ? (
                      <p className="mx-4 mb-4 line-clamp-2 border-t border-line pt-3 text-small text-ink2">
                        Your note: {r.note}
                      </p>
                    ) : undefined
                  }
                />
              ))}
            </Staggered>
          )}
        </div>
      </PullToRefresh>
    </Screen>
  )
}
