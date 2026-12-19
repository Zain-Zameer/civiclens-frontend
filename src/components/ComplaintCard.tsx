import { ImageSquare, Users } from '@phosphor-icons/react'
import { motion } from 'framer-motion'
import { useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { CATEGORY, STATUS_META, cn, dur, ease, haptic, reference, sev, shortAddress, timeAgo } from '../lib/ui'
import type { Complaint } from '../lib/types'
import { CategoryIcon, StatusTag } from './bits'
import { SeverityMeter } from './severity'
import { rememberOrigin } from './SharedHero'

/**
 * One report in a list. A real link (not role="button"), so it opens with
 * Enter, middle-clicks into a tab, and reads as "link, Pothole or broken road,
 * Being fixed, …" to a screen reader.
 */
export function ComplaintCard({
  complaint,
  to,
  footer,
  urgentRail,
  rank,
  updated,
}: {
  complaint: Complaint
  to: string
  footer?: ReactNode
  /** official queue: urgent rows get a danger outline (never a side stripe) */
  urgentRail?: boolean
  /** official queue position, shown as a numbered tag */
  rank?: number
  /** citizen: the status changed since they last looked */
  updated?: boolean
}) {
  const thumb = useRef<HTMLDivElement>(null)
  const urgent = urgentRail && complaint.final_severity >= 5
  const s = sev(complaint.final_severity)
  const label = [
    rank ? `Number ${rank} in the queue.` : '',
    CATEGORY[complaint.category].label + ',',
    STATUS_META[complaint.status].label + ',',
    `how serious ${s.level} of 5, ${s.label},`,
    shortAddress(complaint.address) + ',',
    reference(complaint.id),
    updated ? ', updated' : '',
  ].join(' ')

  return (
    <motion.article
      variants={{
        hidden: { opacity: 0, y: 6 },
        show: { opacity: 1, y: 0, transition: { duration: dur.base, ease } },
      }}
      className={cn('card relative', urgent && 'border-danger/50')}
    >
      <Link
        to={to}
        aria-label={label}
        onClick={() => {
          haptic(8)
          rememberOrigin(thumb.current)
        }}
        className="flex gap-3 rounded-card p-4 press focus-ring"
      >
        <div ref={thumb} className="relative size-thumb shrink-0 overflow-hidden rounded-input border border-line bg-fill">
          {complaint.cover_image_url ? (
            <img src={complaint.cover_image_url} alt="" loading="lazy" className="size-full object-cover" />
          ) : (
            <span className="grid size-full place-items-center text-muted-foreground">
              <ImageSquare size={24} aria-hidden />
            </span>
          )}
          {rank !== undefined && (
            <span className="num absolute left-1 top-1 grid min-w-6 place-items-center rounded-tag bg-ink px-1 py-0.5 text-caption text-bg" aria-hidden>
              {rank}
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1" aria-hidden>
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-2 text-label text-ink">{CATEGORY[complaint.category].label}</h3>
            <span className="flex shrink-0 items-center gap-1.5">
              {updated && (
                <span className="inline-flex items-center gap-1 text-caption text-danger">
                  <span className="size-2 rounded-full bg-danger" />
                  Updated
                </span>
              )}
              <StatusTag status={complaint.status} />
            </span>
          </div>

          <p className="mt-0.5 truncate text-small text-ink2">{shortAddress(complaint.address)}</p>

          <SeverityMeter value={complaint.final_severity} compact className="mt-2" />

          <div className="mt-1.5 flex min-w-0 items-center gap-x-3 text-tiny text-muted-foreground">
            <span className="num shrink-0">{reference(complaint.id)}</span>
            <span className="inline-flex min-w-0 items-center gap-1 truncate">
              <CategoryIcon category={complaint.category} size={14} />
              {CATEGORY[complaint.category].short}
            </span>
            {complaint.report_count > 1 && (
              <span className="inline-flex shrink-0 items-center gap-1">
                <Users size={14} aria-hidden />
                <span className="num">{complaint.report_count}</span>
              </span>
            )}
            <span className="ml-auto shrink-0">{timeAgo(complaint.created_at)}</span>
          </div>
        </div>
      </Link>
      {footer}
    </motion.article>
  )
}
