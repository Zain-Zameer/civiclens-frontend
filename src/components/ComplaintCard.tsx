import { ImageSquare, Users } from '@phosphor-icons/react'
import { motion } from 'framer-motion'
import { useRef } from 'react'
import { useNavigate } from 'react-router-dom'

import { CATEGORY, cn, ease, haptic, reference, sev, shortAddress, timeAgo } from '../lib/ui'
import type { Complaint } from '../lib/types'
import { CategoryIcon, SeverityMeter, StatusTag } from './bits'
import { rememberOrigin } from './SharedHero'

export function ComplaintCard({
  complaint,
  to,
  footer,
  urgentRail,
}: {
  complaint: Complaint
  to: string
  footer?: React.ReactNode
  /** official queue: a thin red left border on urgent rows */
  urgentRail?: boolean
}) {
  const navigate = useNavigate()
  const thumb = useRef<HTMLDivElement>(null)
  const meta = sev(complaint.final_severity)
  const urgent = urgentRail && complaint.final_severity >= 5

  const open = () => {
    haptic(8)
    rememberOrigin(thumb.current)
    navigate(to)
  }

  return (
    <motion.article
      variants={{
        hidden: { opacity: 0, y: 8 },
        show: { opacity: 1, y: 0, transition: { duration: 0.24, ease } },
      }}
      onClick={open}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && open()}
      className={cn(
        'card cursor-pointer p-4 press focus-ring',
        urgent && 'border-l-[3px] border-l-sev5',
      )}
    >
      <div className="flex gap-3">
        <div
          ref={thumb}
          className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-input border border-line bg-fill"
        >
          {complaint.cover_image_url ? (
            <img
              src={complaint.cover_image_url}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="grid h-full w-full place-items-center text-muted">
              <ImageSquare size={24} aria-hidden />
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-2 text-body font-semibold text-ink">
              {CATEGORY[complaint.category].label}
            </h3>
            <StatusTag status={complaint.status} className="shrink-0" />
          </div>

          <p className="mt-0.5 truncate text-small text-ink2">
            {shortAddress(complaint.address)}
          </p>

          <div className="mt-2 flex items-center justify-between gap-2">
            <SeverityMeter value={complaint.final_severity} compact />
            <span className="num shrink-0 text-tiny text-muted">
              {reference(complaint.id)}
            </span>
          </div>

          <div className="mt-1.5 flex items-center gap-3 text-tiny text-muted">
            <span className="inline-flex items-center gap-1">
              <CategoryIcon category={complaint.category} size={14} />
              {CATEGORY[complaint.category].short}
            </span>
            {complaint.report_count > 1 && (
              <span className="inline-flex items-center gap-1">
                <Users size={14} aria-hidden />
                <span className="num">{complaint.report_count}</span> people
              </span>
            )}
            <span className="num ml-auto" style={{ color: meta.color }} aria-hidden />
            <span>{timeAgo(complaint.created_at)}</span>
          </div>
        </div>
      </div>
      {footer}
    </motion.article>
  )
}
