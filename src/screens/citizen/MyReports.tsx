import { Camera, ClipboardText } from '@phosphor-icons/react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { Button, Chip, EmptyState, SkeletonCard } from '../../components/bits'
import { ComplaintCard } from '../../components/ComplaintCard'
import { PullToRefresh } from '../../components/PullToRefresh'
import { AppBar, Staggered } from '../../components/shell'
import { useMyReports, useRealtime } from '../../lib/queries'
import { useAuth } from '../../lib/store'

type Filter = 'all' | 'open' | 'fixed'

export function MyReports() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [filter, setFilter] = useState<Filter>('all')
  const query = useMyReports(user?.id)
  useRealtime(['complaints', 'status_events'])

  const unique = useMemo(() => {
    const seen = new Set<string>()
    return (query.data ?? []).filter(
      (r) => r.complaint && !seen.has(r.complaint_id) && seen.add(r.complaint_id),
    )
  }, [query.data])

  const counts = useMemo(
    () => ({
      all: unique.length,
      open: unique.filter((r) => !['resolved', 'rejected'].includes(r.complaint!.status)).length,
      fixed: unique.filter((r) => r.complaint!.status === 'resolved').length,
    }),
    [unique],
  )

  const rows =
    filter === 'open'
      ? unique.filter((r) => !['resolved', 'rejected'].includes(r.complaint!.status))
      : filter === 'fixed'
        ? unique.filter((r) => r.complaint!.status === 'resolved')
        : unique

  return (
    <>
      <AppBar title="My reports" large />

      <div className="flex gap-2 px-screen pb-4">
        {(
          [
            ['all', 'All'],
            ['open', 'Open'],
            ['fixed', 'Fixed'],
          ] as [Filter, string][]
        ).map(([key, label]) => (
          <Chip key={key} active={filter === key} onClick={() => setFilter(key)}>
            {label} <span className="num font-normal">{counts[key]}</span>
          </Chip>
        ))}
      </div>

      <PullToRefresh onRefresh={() => query.refetch()}>
        <div className="px-screen pb-8">
          {query.isLoading ? (
            <div className="space-y-3">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={<ClipboardText size={30} aria-hidden />}
              title={filter === 'all' ? 'No reports yet' : `Nothing ${filter} yet`}
              body={
                filter === 'all'
                  ? 'Next time you walk past a pothole or a pile of rubbish, send it in. It takes about ten seconds.'
                  : 'Switch the filter above to see your other reports.'
              }
              action={
                filter === 'all' ? (
                  <Button onClick={() => navigate('/app/report')}>
                    <Camera size={20} weight="fill" aria-hidden /> Report a problem
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <Staggered className="space-y-3">
              {rows.map((r) => (
                <ComplaintCard
                  key={r.id}
                  complaint={r.complaint!}
                  to={`/app/complaint/${r.complaint_id}`}
                  footer={
                    r.note ? (
                      <p className="mt-3 border-t border-line pt-3 text-small text-ink2">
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
    </>
  )
}
