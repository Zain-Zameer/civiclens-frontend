import { ArrowsHorizontal } from '@phosphor-icons/react'
import { motion, useReducedMotion } from 'framer-motion'
import { useRef, useState } from 'react'

import { cn, haptic } from '../lib/ui'

/**
 * Before/after compare as a swipe slider (DESIGN.md, Components).
 *
 * - Touch/mouse: drag anywhere on the photo. The pointer is captured, extra
 *   fingers are ignored, and `touch-action: pan-y` lets the page still scroll
 *   vertically on a phone.
 * - Keyboard / screen reader: the slider IS a native range input laid over the
 *   photo, so arrows move 5%, Home/End jump to the ends, and it is announced
 *   as "Before and after comparison, 60% before photo".
 */
export function BeforeAfter({
  before,
  after,
  className,
  beforeLabel = 'Before',
  afterLabel = 'After',
}: {
  before: string
  after: string
  className?: string
  beforeLabel?: string
  afterLabel?: string
}) {
  const wrap = useRef<HTMLDivElement>(null)
  const pointer = useRef<number | null>(null)
  const [pct, setPct] = useState(50)

  const move = (clientX: number) => {
    const box = wrap.current?.getBoundingClientRect()
    if (!box) return
    setPct(Math.round(Math.max(0, Math.min(100, ((clientX - box.left) / box.width) * 100))))
  }

  return (
    <div
      ref={wrap}
      className={cn(
        'group relative aspect-photo touch-pan-y select-none overflow-hidden rounded-card border border-line bg-media',
        className,
      )}
      onPointerDown={(e) => {
        if (pointer.current !== null) return // ignore a second finger
        pointer.current = e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
        haptic(6)
        move(e.clientX)
      }}
      onPointerMove={(e) => pointer.current === e.pointerId && move(e.clientX)}
      onPointerUp={(e) => pointer.current === e.pointerId && (pointer.current = null)}
      onPointerCancel={() => (pointer.current = null)}
    >
      <img src={after} alt={`${afterLabel} photo`} className="absolute inset-0 size-full object-cover" draggable={false} />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pct}% 0 0)` }}>
        <img src={before} alt={`${beforeLabel} photo`} className="absolute inset-0 size-full object-cover" draggable={false} />
      </div>

      <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-media/75 px-2.5 py-1 text-caption text-on-media">
        {beforeLabel}
      </span>
      <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-primary px-2.5 py-1 text-caption text-on-primary">
        {afterLabel}
      </span>

      {/* the divider and its handle */}
      <div className="pointer-events-none absolute inset-y-0 -ml-px w-0.5 bg-on-media" style={{ left: `${pct}%` }} aria-hidden>
        <span className="absolute left-1/2 top-1/2 grid size-tap -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-on-media text-media shadow-raised ring-yellow ring-offset-2 ring-offset-media group-has-[:focus-visible]:ring-2">
          <ArrowsHorizontal size={20} weight="bold" />
        </span>
      </div>

      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={pct}
        onChange={(e) => setPct(Number(e.target.value))}
        aria-label="Before and after comparison"
        aria-valuetext={`${pct}% ${beforeLabel.toLowerCase()} photo`}
        className="pointer-events-none absolute inset-0 size-full cursor-ew-resize opacity-0"
      />
    </div>
  )
}

/** Shown while the AI compares the two photos: a scan line sweeps both.
 *  Under reduced motion the line stays put and the label does the talking. */
export function CompareScan({ before, after }: { before: string; after: string }) {
  const reduce = useReducedMotion()
  return (
    <div className="grid grid-cols-2 gap-3" role="status" aria-label="Comparing the two photos">
      {[
        { src: before, label: 'Before' },
        { src: after, label: 'After' },
      ].map((p, i) => (
        <div key={p.label} className="relative overflow-hidden rounded-input border border-line bg-media">
          <img src={p.src} alt={`${p.label} photo`} className="aspect-square w-full object-cover" />
          {!reduce && (
            <motion.span
              initial={{ top: '0%' }}
              animate={{ top: ['0%', '100%'] }}
              transition={{ duration: 1.6, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut', delay: i * 0.12 }}
              className="absolute inset-x-0 h-0.5 bg-yellow"
              aria-hidden
            />
          )}
          <span className="absolute bottom-2 left-2 rounded-full bg-media/75 px-2 py-0.5 text-caption text-on-media">
            {p.label}
          </span>
        </div>
      ))}
    </div>
  )
}
