import { CaretLeft } from '@phosphor-icons/react'
import { motion } from 'framer-motion'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import { cn, dur, ease, haptic, stagger } from '../lib/ui'

/* ------------------------------------------------------------ phone frame */

const FrameContext = createContext<HTMLElement | null>(null)
export const useFrame = () => useContext(FrameContext)

/** Full-bleed on phones; a framed device only from 640px up (so a 430px
 *  phone never shows grey gutters). */
export function PhoneFrame({ children }: { children: ReactNode }) {
  const [el, setEl] = useState<HTMLElement | null>(null)

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-bg sm:bg-fill">
      <div className="mx-auto flex h-full w-full flex-col sm:max-w-phone sm:py-7">
        <div
          ref={(node) => {
            if (node !== el) setEl(node)
          }}
          className={cn(
            'relative flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-bg',
            'sm:max-h-phone sm:rounded-frame sm:border sm:border-line sm:shadow-raised',
          )}
        >
          <FrameContext.Provider value={el}>{children}</FrameContext.Provider>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------- route change announcer */

/** On every in-app navigation, move focus to the new screen's h1 so keyboard
 *  and screen-reader users land on the new page (WCAG 2.4.3, 4.1.3). */
export function RouteFocus() {
  const { pathname } = useLocation()
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const t = window.setTimeout(() => {
      // a screen that already placed focus (e.g. the code input) keeps it
      const active = document.activeElement
      if (active && active !== document.body && active.closest('main')) return
      const h = document.querySelector<HTMLElement>('main h1, h1')
      if (h) {
        if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1')
        h.focus({ preventScroll: true })
      }
    }, 260)
    return () => window.clearTimeout(t)
  }, [pathname])
  return null
}

/** Sets the browser tab title, e.g. "My reports · CivicLens". */
export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    if (title) document.title = `${title} · CivicLens`
  }, [title])
}

/* ----------------------------------------------------------------- screen */

export function Screen({
  children,
  className,
  scroll = true,
}: {
  children: ReactNode
  className?: string
  scroll?: boolean
}) {
  return (
    <motion.main
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: dur.fast } }}
      transition={{ duration: dur.base, ease }}
      className={cn(
        'relative flex min-h-0 flex-1 flex-col',
        scroll && 'overflow-y-auto overscroll-contain no-scrollbar',
        className,
      )}
    >
      {children}
    </motion.main>
  )
}

/* ----------------------------------------------------------------- appbar */

export function AppBar({
  title,
  subtitle,
  back,
  onBack,
  right,
  large,
  sticky = true,
  border = false,
  docTitle,
}: {
  title: ReactNode
  subtitle?: ReactNode
  back?: boolean
  onBack?: () => void
  right?: ReactNode
  large?: boolean
  sticky?: boolean
  border?: boolean
  /** tab title when `title` is not plain text */
  docTitle?: string
}) {
  const navigate = useNavigate()
  useDocumentTitle(docTitle ?? (typeof title === 'string' ? title : undefined))
  return (
    <header
      className={cn(
        'z-sticky flex items-center gap-2 px-screen pb-3 safe-top',
        sticky && 'sticky top-0 bg-bg',
        border && 'border-b border-line',
      )}
    >
      {back && (
        <button
          type="button"
          aria-label="Go back"
          onClick={() => {
            haptic(8)
            onBack ? onBack() : navigate(-1)
          }}
          className="-ml-2.5 grid size-tap shrink-0 place-items-center rounded-full text-ink press focus-ring hover:bg-fill"
        >
          <CaretLeft size={24} weight="bold" aria-hidden />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <h1 className={cn('text-ink outline-none', large ? 'text-title' : 'line-clamp-1 text-section')}>{title}</h1>
        {subtitle && <p className="line-clamp-1 text-small text-ink2">{subtitle}</p>}
      </div>
      {right && <div className="flex shrink-0 items-center gap-1">{right}</div>}
    </header>
  )
}

/* ------------------------------------------------------- staggered lists */

export function Staggered({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode
  className?: string
  delay?: number
}) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="show"
      variants={{ hidden: {}, show: { transition: { staggerChildren: stagger, delayChildren: delay } } }}
    >
      {children}
    </motion.div>
  )
}

export function StaggerItem({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 6 },
        show: { opacity: 1, y: 0, transition: { duration: dur.base, ease } },
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

/* -------------------------------------------------------------- wordmark */

/** A lens: a green tile with a yellow road-marking dash through the aperture. */
export function Wordmark({ className, label = true }: { className?: string; label?: boolean }) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <span className="relative grid size-7 place-items-center rounded-tag bg-primary" aria-hidden>
        <span className="size-3 rounded-full border-2 border-on-primary" />
        <span className="absolute bottom-1.5 h-0.5 w-3 rounded-full bg-yellow" />
      </span>
      {label && <span className="text-body font-bold tracking-tight text-ink">CivicLens</span>}
    </div>
  )
}
