import { ArrowsHorizontal } from '@phosphor-icons/react'
import { motion } from 'framer-motion'
import { useRef, useState } from 'react'

import { haptic } from '../lib/ui'

/** Drag the handle to compare the photo before and after the work. */
export function BeforeAfter({
  before,
  after,
  className,
}: {
  before: string
  after: string
  className?: string
}) {
  const wrap = useRef<HTMLDivElement>(null)
  const [pct, setPct] = useState(52)
  const dragging = useRef(false)

  const move = (clientX: number) => {
    const box = wrap.current?.getBoundingClientRect()
    if (!box) return
    setPct(Math.max(2, Math.min(98, ((clientX - box.left) / box.width) * 100)))
  }

  return (
    <div
      ref={wrap}
      className={`relative select-none overflow-hidden rounded-card border border-line ${className ?? ''}`}
      onPointerDown={(e) => {
        dragging.current = true
        haptic(6)
        move(e.clientX)
        ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
      }}
      onPointerMove={(e) => dragging.current && move(e.clientX)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
      role="group"
      aria-label="Before and after the work"
    >
      <img src={after} alt="After the work" className="block h-full w-full object-cover" />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pct}% 0 0)` }}>
        <img src={before} alt="Before the work" className="block h-full w-full object-cover" />
      </div>

      <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-ink/80 px-2.5 py-1 text-tiny font-semibold text-white">
        Before
      </span>
      <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-primary px-2.5 py-1 text-tiny font-semibold text-white">
        After
      </span>

      <div
        className="pointer-events-none absolute inset-y-0 w-[3px] bg-white"
        style={{ left: `calc(${pct}% - 1.5px)` }}
      >
        <span className="absolute left-1/2 top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-line bg-white text-ink shadow-raised">
          <ArrowsHorizontal size={20} weight="bold" aria-hidden />
        </span>
      </div>
    </div>
  )
}

/** Shown while the AI compares the two photos. */
export function CompareScan({ before, after }: { before: string; after: string }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {[
        { src: before, label: 'Before' },
        { src: after, label: 'After' },
      ].map((p, i) => (
        <div key={p.label} className="relative overflow-hidden rounded-input border border-line">
          <img src={p.src} alt={p.label} className="aspect-square w-full object-cover" />
          <motion.span
            initial={{ top: '-5%' }}
            animate={{ top: ['-5%', '103%'] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut', delay: i * 0.12 }}
            className="absolute inset-x-0 h-[3px] bg-yellow"
            aria-hidden
          />
          <span className="absolute bottom-2 left-2 rounded-full bg-ink/80 px-2 py-0.5 text-tiny font-semibold text-white">
            {p.label}
          </span>
        </div>
      ))}
    </div>
  )
}
