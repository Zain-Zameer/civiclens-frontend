import { motion } from 'framer-motion'
import { useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

import { CategoryIcon } from '@/components/bits'
import { ComplaintSeverity } from '@/components/severity'
import { rememberOrigin } from '@/components/SharedHero'
import { Badge } from '@/components/ui/badge'
import type { Complaint, Status } from '@/lib/types'
import { CATEGORY, STATUS_META, dur, ease, haptic, reference, sev, shortAddress, timeAgo } from '@/lib/ui'
import { cn } from '@/lib/utils'

/** Finished reports wear the quiet pill; everything still moving is yellow. */
export function isDone(status: Status) {
  return status === 'resolved' || status === 'rejected'
}

export function StatusBadge({ status, className }: { status: Status; className?: string }) {
  return (
    <Badge variant={isDone(status) ? 'done' : 'status'} className={className}>
      {STATUS_META[status].label}
    </Badge>
  )
}

/**
 * One report as a list row (target.md §5, Reference C history rows): photo or
 * icon well, title over place, severity + reference, trailing status pill.
 * A real link whose label reads the whole row to a screen reader.
 */
export function ReportRow({
  complaint,
  to,
  updated,
  footer,
  className,
}: {
  complaint: Complaint
  to: string
  updated?: boolean
  /** a line under the row, aligned with the text (e.g. the citizen's note) */
  footer?: ReactNode
  className?: string
}) {
  const thumb = useRef<HTMLSpanElement>(null)
  const s = sev(complaint.final_severity)
  const label = [
    CATEGORY[complaint.category].label + ',',
    STATUS_META[complaint.status].label + ',',
    `how serious ${s.level} of 5, ${s.label},`,
    shortAddress(complaint.address) + ',',
    reference(complaint.id),
    updated ? ', updated' : '',
  ].join(' ')

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 6 },
        show: { opacity: 1, y: 0, transition: { duration: dur.base, ease } },
      }}
    >
      <Link
        to={to}
        aria-label={label}
        onClick={() => {
          haptic(8)
          rememberOrigin(thumb.current)
        }}
        className={cn(
          'flex items-center gap-3 rounded-md px-4 py-3.5 press focus-ring hover:bg-muted/60',
          className,
        )}
      >
        <span
          ref={thumb}
          className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-sm bg-muted text-foreground"
          aria-hidden
        >
          {complaint.cover_image_url ? (
            <img src={complaint.cover_image_url} alt="" loading="lazy" className="size-full object-cover" />
          ) : (
            <CategoryIcon category={complaint.category} size={22} />
          )}
        </span>

        <span className="min-w-0 flex-1" aria-hidden>
          <span className="flex items-center gap-1.5">
            <span className="truncate text-headline text-foreground">{CATEGORY[complaint.category].short}</span>
            {updated && <span className="size-2 shrink-0 rounded-full bg-destructive" />}
          </span>
          <span className="block truncate text-callout text-muted-foreground">
            {shortAddress(complaint.address)} · {timeAgo(complaint.updated_at || complaint.created_at)}
          </span>
          <span className="mt-1 flex min-w-0 items-center gap-2">
            <ComplaintSeverity value={complaint.final_severity} />
            <span className="num min-w-0 truncate text-caption text-muted-foreground">{reference(complaint.id)}</span>
          </span>
        </span>

        <StatusBadge status={complaint.status} className="self-start mt-px" />
      </Link>
      {footer && <div className="-mt-1.5 pb-3.5 pl-[4.75rem] pr-4">{footer}</div>}
    </motion.div>
  )
}
