/**
 * Tells a resident, while the app is open, that one of THEIR reports moved:
 * a toast "CL-4F2A is now Being fixed" with a View action, plus the unread dot
 * on the card and on the My reports tab (lib/updates.ts).
 *
 * Mounted by every citizen screen that should hear about it (the four tabs and
 * the report detail), because App.tsx belongs to the shared layer. It is safe
 * to mount more than once: the bookkeeping below lives at module level, so two
 * mounted copies (for example during a screen cross-fade), or the two events
 * one change produces (a complaints UPDATE and a status_events INSERT), still
 * give exactly one toast: the first copy to see a status records it, and the
 * rest find nothing new.
 */
import { Bell, SealCheck } from '@phosphor-icons/react'
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'

import { useMyReports, useRealtime } from '../../lib/queries'
import { useAuth } from '../../lib/store'
import type { Status } from '../../lib/types'
import { STATUS_META, reference } from '../../lib/ui'
import { useUpdates } from '../../lib/updates'

const STATUSES = Object.keys(STATUS_META) as Status[]
/** a refused fix photo is logged with the case's current status: not a change */
const FAILED_CHECK = /^AI verification failed/

/** complaint id -> the status this device last knew about */
const known = new Map<string, Status>()

export function StatusNotifier({ exceptId }: { exceptId?: string }) {
  const navigate = useNavigate()
  const userId = useAuth((s) => s.user?.id)
  const mine = useMyReports(userId)
  const mark = useUpdates((s) => s.mark)

  // Seed what we know from the list. Only fill gaps: overwriting here could
  // race a refetch that already carries the new status and swallow the toast.
  useEffect(() => {
    for (const r of mine.data ?? []) {
      if (r.complaint && !known.has(r.complaint_id)) known.set(r.complaint_id, r.complaint.status)
    }
  }, [mine.data])

  useRealtime(['complaints', 'status_events'], (change) => {
    let id: string | undefined
    let status: Status | undefined

    if (change.table === 'complaints' && change.eventType === 'UPDATE') {
      id = change.new.id as string | undefined
      status = change.new.status as Status | undefined
    } else if (change.table === 'status_events' && change.eventType === 'INSERT') {
      if (FAILED_CHECK.test(String(change.new.note ?? ''))) return
      id = change.new.complaint_id as string | undefined
      status = change.new.status as Status | undefined
    }
    if (!id || !status || !STATUSES.includes(status)) return

    const isMine = (mine.data ?? []).some((r) => r.complaint_id === id)
    if (!isMine) return

    const before = known.get(id)
    known.set(id, status)
    if (before === status || status === 'submitted') return

    // the person is looking at this report already: the page updates itself
    if (id === exceptId) return

    mark(id)
    const fixed = status === 'resolved'
    const target = id
    toast(`${reference(id)} is now ${STATUS_META[status].label}`, {
      id: `${id}:${status}`,
      description: STATUS_META[status].blurb,
      icon: fixed ? (
        <SealCheck size={20} className="text-primary" aria-hidden />
      ) : (
        <Bell size={20} className="text-ink2" aria-hidden />
      ),
      action: {
        label: 'View',
        onClick: () => navigate(`/app/complaint/${target}`),
      },
    })
  })

  return null
}
