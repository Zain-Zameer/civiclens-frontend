import { ArrowsClockwise } from '@phosphor-icons/react'
import { motion, useMotionValue, useTransform } from 'framer-motion'
import { useRef, useState, type ReactNode } from 'react'

import { cn, haptic } from '../lib/ui'

/* Gesture physics, not layout: how far the finger travels before a release
   refreshes, and the most the content can be pulled. */
const THRESHOLD = 66
const MAX = 104

/**
 * Pull down at the top of the list to refresh. This is a touch shortcut only:
 * every screen that uses it also refreshes itself through realtime, and shows
 * a Retry button when a load fails, so nobody needs the gesture (WCAG 2.5.7).
 */
export function PullToRefresh({
  onRefresh,
  children,
  className,
}: {
  onRefresh: () => Promise<unknown>
  children: ReactNode
  className?: string
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const startY = useRef<number | null>(null)
  const armed = useRef(false)
  const y = useMotionValue(0)
  const [busy, setBusy] = useState(false)

  const rotate = useTransform(y, [0, MAX], [0, 300])
  const scale = useTransform(y, [0, THRESHOLD], [0.7, 1])
  const opacity = useTransform(y, [8, THRESHOLD * 0.8], [0, 1])
  const shift = useTransform(y, (v) => v * 0.5)

  const end = async () => {
    const pulled = y.get()
    startY.current = null
    if (pulled >= THRESHOLD && !busy) {
      setBusy(true)
      haptic(10)
      y.set(THRESHOLD * 0.7)
      try {
        await onRefresh()
      } finally {
        setBusy(false)
        y.set(0)
      }
    } else {
      y.set(0)
    }
  }

  return (
    <div className={cn('relative flex min-h-0 flex-1 flex-col', className)}>
      <motion.div
        style={{ opacity, y: shift }}
        className="pointer-events-none absolute inset-x-0 top-1 z-raised grid place-items-center"
        aria-hidden
      >
        <motion.div
          style={{ rotate, scale }}
          className="grid size-10 place-items-center rounded-full border border-line bg-surface text-primary shadow-card"
        >
          <ArrowsClockwise size={20} className={cn(busy && 'animate-spin')} />
        </motion.div>
      </motion.div>
      <span role="status" className="sr-only">
        {busy ? 'Refreshing…' : ''}
      </span>

      <motion.div
        ref={scroller}
        style={{ y }}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain no-scrollbar"
        onTouchStart={(e) => {
          if ((scroller.current?.scrollTop ?? 1) <= 0) {
            startY.current = e.touches[0].clientY
            armed.current = false
          }
        }}
        onTouchMove={(e) => {
          if (startY.current === null || busy) return
          const delta = e.touches[0].clientY - startY.current
          if (delta <= 0) {
            y.set(0)
            return
          }
          const eased = Math.min(MAX, delta * 0.5)
          y.set(eased)
          if (!armed.current && eased >= THRESHOLD) {
            armed.current = true
            haptic(8)
          }
        }}
        onTouchEnd={end}
        onTouchCancel={end}
      >
        {children}
      </motion.div>
    </div>
  )
}
