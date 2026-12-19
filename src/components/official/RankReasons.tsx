import { Baby, Camera, Clock, FirstAid, GraduationCap, Path, Users, type Icon } from '@phosphor-icons/react'

import { ageDays, SEVERITY, sevLevel } from '../../lib/ui'
import type { Complaint } from '../../lib/types'

const PLACE_ICON: Record<string, Icon> = {
  school: GraduationCap,
  college: GraduationCap,
  university: GraduationCap,
  kindergarten: Baby,
  childcare: Baby,
  hospital: FirstAid,
  clinic: FirstAid,
}

/**
 * Why the report sits where it does in the queue, in plain words instead of an
 * unexplained "priority 4.5". Mirrors the backend's rule (severity.py): how
 * serious the photo looks, plus a bump for many reporters, for age, and for
 * being near a school, hospital or main road.
 */
export function RankReasons({ c }: { c: Complaint }) {
  const looks = SEVERITY[sevLevel(c.visual_severity)].label.toLowerCase()
  const days = ageDays(c.created_at)
  const open = c.status !== 'resolved' && c.status !== 'rejected'
  const places = c.near_sensitive_place?.found ? c.near_sensitive_place.items.slice(0, 3) : []

  const reasons: { icon: Icon; text: string }[] = [{ icon: Camera, text: `The photo looks ${looks}` }]
  if (c.report_count >= 3) reasons.push({ icon: Users, text: `${c.report_count} people reported it` })
  if (open && days > 7)
    reasons.push({ icon: Clock, text: days > 14 ? 'Open for more than two weeks' : 'Open for more than a week' })

  return (
    <ul className="divide-y divide-border">
      {reasons.map((r) => (
        <li key={r.text} className="flex items-center gap-3 py-2.5 text-body text-foreground first:pt-0 last:pb-0">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted" aria-hidden>
            <r.icon size={20} />
          </span>
          {r.text}
        </li>
      ))}
      {places.length > 0 && (
        <li className="flex items-start gap-3 py-2.5 text-body text-foreground last:pb-0">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted" aria-hidden>
            <Path size={20} />
          </span>
          <div className="min-w-0 pt-2">
            Near places that need safe streets
            <ul className="mt-1.5 space-y-1">
              {places.map((p) => {
                const Ico = PLACE_ICON[p.kind] ?? Path
                return (
                  <li key={`${p.kind}-${p.name}`} className="flex items-center gap-2 text-callout text-muted-foreground">
                    <Ico size={16} className="shrink-0" aria-hidden />
                    <span className="min-w-0 truncate">{p.name}</span>
                    <span className="num shrink-0">· {p.distance_m} m</span>
                  </li>
                )
              })}
            </ul>
          </div>
        </li>
      )}
    </ul>
  )
}
