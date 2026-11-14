import { Camera, ClipboardText, House, MapTrifold, UserCircle } from '@phosphor-icons/react'
import { motion } from 'framer-motion'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'

import { cn, ease, haptic } from '../lib/ui'

const TABS: { to: string; label: string; icon: typeof House; exact?: boolean }[] = [
  { to: '/app', label: 'Home', icon: House, exact: true },
  { to: '/app/nearby', label: 'Map', icon: MapTrifold },
  { to: '/app/reports', label: 'My reports', icon: ClipboardText },
  { to: '/app/profile', label: 'Profile', icon: UserCircle },
]

export function TabBar() {
  const navigate = useNavigate()
  const { pathname } = useLocation()

  return (
    <nav
      aria-label="Main"
      className="relative z-40 shrink-0 border-t border-line bg-surface px-1 safe-bottom"
    >
      <div className="grid grid-cols-[1fr_1fr_72px_1fr_1fr] items-end">
        {TABS.slice(0, 2).map((t) => (
          <Tab key={t.to} {...t} active={t.exact ? pathname === t.to : pathname.startsWith(t.to)} />
        ))}

        <div className="flex flex-col items-center">
          <button
            type="button"
            onClick={() => {
              haptic(12)
              navigate('/app/report')
            }}
            className="-mt-6 grid h-[58px] w-[58px] place-items-center rounded-full bg-primary text-white shadow-raised press focus-ring hover:bg-primary-hover"
          >
            <Camera size={28} weight="fill" aria-hidden />
          </button>
          <span className="pb-2 pt-1 text-[0.8125rem] font-semibold text-ink">Report</span>
        </div>

        {TABS.slice(2).map((t) => (
          <Tab key={t.to} {...t} active={pathname.startsWith(t.to)} />
        ))}
      </div>
    </nav>
  )
}

function Tab({
  to,
  label,
  icon: Icon,
  active,
}: {
  to: string
  label: string
  icon: typeof House
  active: boolean
  exact?: boolean
}) {
  return (
    <NavLink
      to={to}
      end={to === '/app'}
      onClick={() => haptic(8)}
      aria-current={active ? 'page' : undefined}
      className="relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 pb-2 pt-2.5 focus-ring"
    >
      <Icon
        size={24}
        weight={active ? 'fill' : 'regular'}
        className={active ? 'text-primary' : 'text-ink2'}
        aria-hidden
      />
      <span
        className={cn(
          'whitespace-nowrap text-[0.8125rem] leading-none',
          active ? 'font-semibold text-primary' : 'text-ink2',
        )}
      >
        {label}
      </span>
      {active && (
        <motion.span
          layoutId="tab-underline"
          transition={{ duration: 0.22, ease }}
          className="absolute bottom-0.5 h-[3px] w-7 rounded-full bg-yellow"
          aria-hidden
        />
      )}
    </NavLink>
  )
}
