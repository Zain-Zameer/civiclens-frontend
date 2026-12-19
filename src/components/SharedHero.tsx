import { useLayoutEffect, useRef, type ReactNode } from 'react'

import { cn, prefersReducedMotion } from '../lib/ui'

/* A real FLIP shared-element transition between a list card and its detail
   page: the card remembers its rect on tap, the detail hero flies out of it.

   The remembered rect is kept (not consumed) for a short window so React's
   StrictMode double-invoked effects replay the same animation instead of
   leaving the element stuck mid-transform. */

const FRESH_MS = 1500

let origin: { rect: DOMRect; at: number } | null = null

export function rememberOrigin(el: Element | null) {
  origin = el ? { rect: el.getBoundingClientRect(), at: performance.now() } : null
}

function peekOrigin(): DOMRect | null {
  if (!origin) return null
  if (performance.now() - origin.at > FRESH_MS) {
    origin = null
    return null
  }
  return origin.rect
}

export function SharedHero({
  children,
  className,
  radius = 20,
}: {
  children: ReactNode
  className?: string
  radius?: number
}) {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const from = peekOrigin()
    const el = ref.current
    if (!from || !el || prefersReducedMotion()) return

    const to = el.getBoundingClientRect()
    if (!to.width || !to.height) return

    const dx = from.left - to.left
    const dy = from.top - to.top
    const sx = from.width / to.width
    const sy = from.height / to.height

    const reset = () => {
      el.style.transition = ''
      el.style.transform = ''
      el.style.borderRadius = ''
      el.style.transformOrigin = ''
      el.style.willChange = ''
    }

    el.style.transformOrigin = 'top left'
    el.style.willChange = 'transform, border-radius'
    el.style.borderRadius = `${radius}px`
    el.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`

    // two frames so the browser paints the "from" state before transitioning
    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        // the slow token (300 ms, ease-out): DESIGN.md caps UI motion at 300 ms
        el.style.transition =
          'transform var(--dur-slow) var(--ease-out), border-radius var(--dur-slow) var(--ease-out)'
        el.style.transform = 'none'
        el.style.borderRadius = ''
      })
    })

    el.addEventListener('transitionend', reset, { once: true })
    // belt and braces: never leave the hero stuck if the transition is dropped
    const safety = window.setTimeout(reset, 600)

    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
      window.clearTimeout(safety)
      el.removeEventListener('transitionend', reset)
      reset()
    }
  }, [radius])

  return (
    <div ref={ref} className={cn('overflow-hidden', className)}>
      {children}
    </div>
  )
}
