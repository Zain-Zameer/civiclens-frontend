import {
  Camera,
  ClipboardText,
  House,
  ListChecks,
  MapTrifold,
  Monitor,
  Moon,
  SignOut,
  Sun,
  UserCircle,
  VideoCamera,
  type Icon,
} from '@phosphor-icons/react'
import { motion } from 'framer-motion'
import { useState, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'

import { useAuth, useTheme, type ThemeMode } from '../lib/store'
import { cn, dur, ease, haptic } from '../lib/ui'
import { Button, SegmentedControl, Switch } from './bits'
import { Sheet } from './Sheet'

/* ------------------------------------------------------------ one tab */

/**
 * Active state carries two cues, neither colour alone: a filled icon on a
 * road-marking yellow pill (ink on yellow, 10:1) and a bold label.
 */
function TabItem({
  label,
  icon: Ico,
  active,
  badge,
}: {
  label: string
  icon: Icon
  active: boolean
  badge?: boolean
}) {
  return (
    <>
      <span className="relative grid h-8 w-14 place-items-center">
        {active && (
          <motion.span
            layoutId="tab-pill"
            transition={{ duration: dur.base, ease }}
            className="absolute inset-0 rounded-full bg-yellow"
            aria-hidden
          />
        )}
        <Ico
          size={22}
          weight={active ? 'fill' : 'regular'}
          className={cn('relative', active ? 'text-on-yellow' : 'text-ink2')}
          aria-hidden
        />
        {badge && (
          <span className="absolute right-2.5 top-0.5 size-2.5 rounded-full border-2 border-surface bg-danger" aria-hidden />
        )}
      </span>
      <span className={cn('whitespace-nowrap text-caption', active ? 'font-bold text-ink' : 'font-medium text-ink2')}>
        {label}
      </span>
    </>
  )
}

const TAB_CLS =
  'relative flex min-h-tabbar min-w-0 flex-col items-center justify-center gap-1 px-0.5 pb-1.5 pt-2 focus-ring rounded-input'

function NavTab({ to, label, icon, end, badge }: { to: string; label: string; icon: Icon; end?: boolean; badge?: boolean }) {
  const { pathname } = useLocation()
  const active = end ? pathname === to : pathname.startsWith(to)
  return (
    <NavLink
      to={to}
      end={end}
      onClick={() => haptic(8)}
      aria-current={active ? 'page' : undefined}
      aria-label={badge ? `${label}, new updates` : undefined}
      className={TAB_CLS}
    >
      <TabItem label={label} icon={icon} active={active} badge={badge} />
    </NavLink>
  )
}

function Bar({ children, label, cols }: { children: ReactNode; label: string; cols: string }) {
  return (
    <nav aria-label={label} className="relative z-nav shrink-0 border-t border-line bg-surface px-1 safe-bottom">
      <div className={cn('grid items-end', cols)}>{children}</div>
    </nav>
  )
}

/* -------------------------------------------------------- citizen bar */

export function TabBar({ reportsBadge }: { reportsBadge?: boolean }) {
  const navigate = useNavigate()

  return (
    <Bar label="Main" cols="grid-cols-5">
      <NavTab to="/app" label="Home" icon={House} end />
      <NavTab to="/app/nearby" label="Map" icon={MapTrifold} />

      {/* the raised Report button: the one thing this app exists for */}
      <div className="flex flex-col items-center">
        <button
          type="button"
          onClick={() => {
            haptic(12)
            navigate('/app/report')
          }}
          aria-label="Report a problem"
          className="-mt-5 grid size-14 place-items-center rounded-full border-4 border-surface bg-primary text-on-primary shadow-raised press focus-ring hover:bg-primary-hover"
        >
          <Camera size={26} weight="fill" aria-hidden />
        </button>
        <span className="pb-1.5 pt-1 text-caption font-bold text-ink" aria-hidden>
          Report
        </span>
      </div>

      <NavTab to="/app/reports" label="My reports" icon={ClipboardText} badge={reportsBadge} />
      <NavTab to="/app/profile" label="Profile" icon={UserCircle} />
    </Bar>
  )
}

/* ------------------------------------------------------- official bar */

/** Officials: the queue, the live watch, and an account sheet. */
export function OfficialTabBar() {
  const [account, setAccount] = useState(false)
  return (
    <>
      <Bar label="Operations" cols="grid-cols-3">
        <NavTab to="/official" label="Queue" icon={ListChecks} end />
        <NavTab to="/official/watch" label="Live watch" icon={VideoCamera} />
        <button
          type="button"
          onClick={() => {
            haptic(8)
            setAccount(true)
          }}
          aria-haspopup="dialog"
          className={TAB_CLS}
        >
          <TabItem label="Account" icon={UserCircle} active={false} />
        </button>
      </Bar>
      <AccountSheet open={account} onOpenChange={setAccount} />
    </>
  )
}

/** Appearance, text size and log out, for officials (citizens have Profile). */
export function AccountSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const navigate = useNavigate()
  const { fullName, user, signOut } = useAuth()
  const { mode, setMode, textSize, setTextSize } = useTheme()
  const [leaving, setLeaving] = useState(false)

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Account" description={fullName || user?.email || undefined}>
      <div className="space-y-6 px-screen pb-2 pt-2">
        <div>
          <p className="mb-2 text-label text-ink">Appearance</p>
          <SegmentedControl<ThemeMode>
            label="Appearance"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'system', label: 'System', icon: <Monitor size={18} aria-hidden /> },
              { value: 'light', label: 'Light', icon: <Sun size={18} aria-hidden /> },
              { value: 'dark', label: 'Dark', icon: <Moon size={18} aria-hidden /> },
            ]}
          />
        </div>
        <Switch
          label="Larger text"
          description="Makes every word on screen about 15% bigger."
          checked={textSize === 'large'}
          onChange={(on) => setTextSize(on ? 'large' : 'normal')}
        />
        <Button
          variant="secondary"
          loading={leaving}
          icon={<SignOut size={20} aria-hidden />}
          onClick={async () => {
            setLeaving(true)
            await signOut()
            onOpenChange(false)
            navigate('/login', { replace: true })
          }}
        >
          Log out
        </Button>
      </div>
    </Sheet>
  )
}
