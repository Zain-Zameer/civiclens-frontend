import { CaretLeft } from '@phosphor-icons/react'
import { motion } from 'framer-motion'
import { createContext, useContext, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'

import { cn, ease, haptic } from '../lib/ui'

/* ------------------------------------------------------------ phone frame */

const FrameContext = createContext<HTMLElement | null>(null)
export const useFrame = () => useContext(FrameContext)

export function PhoneFrame({ children }: { children: ReactNode }) {
  const [el, setEl] = useState<HTMLElement | null>(null)

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-fill">
      <div className="mx-auto flex h-full w-full max-w-[412px] flex-col sm:py-7">
        <div
          ref={(node) => {
            if (node !== el) setEl(node)
          }}
          className={cn(
            'relative flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-bg',
            'sm:max-h-[880px] sm:rounded-[28px] sm:border sm:border-line sm:shadow-raised',
          )}
        >
          <FrameContext.Provider value={el}>{children}</FrameContext.Provider>
        </div>
      </div>
    </div>
  )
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
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease }}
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
}: {
  title: ReactNode
  subtitle?: ReactNode
  back?: boolean
  onBack?: () => void
  right?: ReactNode
  large?: boolean
  sticky?: boolean
  border?: boolean
}) {
  const navigate = useNavigate()
  return (
    <header
      className={cn(
        'z-30 flex items-center gap-2 px-screen pb-3 safe-top',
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
          className="-ml-2.5 grid h-12 w-12 shrink-0 place-items-center rounded-full text-ink press focus-ring hover:bg-fill"
        >
          <CaretLeft size={24} weight="bold" />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <h1 className={cn('truncate text-ink', large ? 'text-title' : 'text-section')}>{title}</h1>
        {subtitle && <p className="truncate text-small text-ink2">{subtitle}</p>}
      </div>
      {right}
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
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05, delayChildren: delay } } }}
    >
      {children}
    </motion.div>
  )
}

export function StaggerItem({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 8 },
        show: { opacity: 1, y: 0, transition: { duration: 0.24, ease } },
      }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

/* -------------------------------------------------------------- wordmark */

export function Wordmark({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <span className="grid h-7 w-7 place-items-center rounded-[8px] bg-primary">
        <span className="h-2.5 w-2.5 rounded-full bg-white" />
      </span>
      <span className="text-[1.0625rem] font-bold tracking-[-0.02em] text-ink">CivicLens</span>
    </div>
  )
}
