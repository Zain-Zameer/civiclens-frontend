import { ArrowsClockwise, Camera, ClipboardText } from '@phosphor-icons/react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { EmptyState } from '@/components/bits'
import { FilterChips, InlineError, ScreenHeader } from '@/components/citizen/blocks'
import { ReportRow } from '@/components/citizen/ReportRow'
import { EmptyReportsIllustration } from '@/components/illustrations'
import { PullToRefresh } from '@/components/PullToRefresh'
import { Screen, Staggered } from '@/components/shell'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useMyReports, useRealtime } from '@/lib/queries'
import { useAuth } from '@/lib/store'
import type { Status } from '@/lib/types'
import { haptic } from '@/lib/ui'
import { useUpdates } from '@/lib/updates'
import { cn } from '@/lib/utils'

/* My reports, redesign v2: same header, chips and rows as Home (target.md §6). */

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
    <Screen scroll={false} className="bg-background">
      <ScreenHeader
        title="My reports"
        subtitle={
          ready && counts.all > 0 ? (
            <>
              <span className="num">{counts.all}</span> sent · <span className="num">{counts.open}</span> still open
            </>
          ) : (
            'Everything you have sent to the city'
          )
        }
        docTitle="My reports"
        right={
          <Button
            variant="outline"
            size="icon"
            aria-label={refreshing ? 'Refreshing' : 'Refresh'}
            onClick={() => {
              haptic(8)
              void query.refetch()
            }}
          >
            <ArrowsClockwise size={20} className={cn(refreshing && 'animate-spin')} aria-hidden />
          </Button>
        }
      />

      {/* filters only once there is something to filter */}
      {(!ready || counts.all > 0 || filter !== 'all') && (
        <div className="pb-3">
          <FilterChips label="Show" options={FILTERS} value={filter} onChange={setFilter} counts={ready ? counts : undefined} />
        </div>
      )}
      <p role="status" className="sr-only">
        {ready ? `${rows.length} ${filter === 'all' ? '' : filter + ' '}${rows.length === 1 ? 'report' : 'reports'} shown` : ''}
      </p>

      <PullToRefresh onRefresh={() => query.refetch()}>
        <div className="px-screen pb-8 pt-1">
          {query.isLoading ? (
            <Card className="divide-y divide-border p-1" role="status" aria-label="Loading your reports">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center gap-3 px-4 py-3.5">
                  <Skeleton className="size-12 shrink-0 rounded-sm" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-3.5 w-1/2" />
                  </div>
                  <Skeleton className="h-7 w-16 rounded-full" />
                </div>
              ))}
            </Card>
          ) : query.isError ? (
            <InlineError
              title="Couldn't load your reports"
              body="Your reports are safe. Check your connection and try again."
              onRetry={() => void query.refetch()}
              retrying={query.isFetching}
            />
          ) : rows.length === 0 ? (
            filter === 'all' ? (
              <EmptyState
                illustration={<EmptyReportsIllustration />}
                title="No reports yet"
                body="Next time you pass a pothole or a pile of rubbish, send it in. It takes about ten seconds."
                action={
                  <Button asChild className="w-full">
                    <Link to="/app/report" onClick={() => haptic(10)}>
                      <Camera size={20} aria-hidden />
                      Report a problem
                    </Link>
                  </Button>
                }
              />
            ) : (
              <Card className="flex flex-col items-center px-6 py-8 text-center">
                <span className="grid size-12 place-items-center rounded-full bg-muted text-foreground" aria-hidden>
                  <ClipboardText size={24} />
                </span>
                <h2 className="mt-3 text-headline text-foreground">
                  {filter === 'open' ? 'Nothing open right now' : 'Nothing fixed yet'}
                </h2>
                <p className="mt-1 max-w-[18rem] text-callout text-muted-foreground">
                  {filter === 'open'
                    ? 'Every report you sent has been fixed or closed.'
                    : 'When the city fixes one of your reports, it shows here with a photo that proves it.'}
                </p>
                <Button variant="outline" size="sm" className="mt-4" onClick={() => setFilter('all')}>
                  Show all reports
                </Button>
              </Card>
            )
          ) : (
            <Card className="p-1">
              <Staggered className="divide-y divide-border" key={filter}>
                {rows.map((r) => (
                  <ReportRow
                    key={r.id}
                    complaint={r.complaint!}
                    to={`/app/complaint/${r.complaint_id}`}
                    updated={!!unread[r.complaint_id]}
                    footer={
                      r.note ? (
                        <p className="rounded-md bg-muted px-3 py-2 text-callout text-muted-foreground">
                          <span className="line-clamp-2">
                            <span className="font-medium text-foreground">Your note: </span>
                            {r.note}
                          </span>
                        </p>
                      ) : undefined
                    }
                  />
                ))}
              </Staggered>
            </Card>
          )}
        </div>
      </PullToRefresh>
    </Screen>
  )
}
