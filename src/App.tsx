import { AnimatePresence, motion } from 'framer-motion'
import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation, useOutlet } from 'react-router-dom'

import { StatusNotifier } from './components/citizen/StatusNotifier'
import { SplashIllustration } from './components/illustrations'
import { PhoneFrame, RouteFocus, Wordmark } from './components/shell'
import { OfficialTabBar, TabBar } from './components/TabBar'
import { useAuth } from './lib/store'
import type { Role } from './lib/types'
import { dur, ease } from './lib/ui'
import { useHasUnread } from './lib/updates'
import { Login } from './screens/Login'
import { Onboarding } from './screens/Onboarding'
import { Signup } from './screens/Signup'
import { VerifyOtp } from './screens/VerifyOtp'
import { ComplaintDetail } from './screens/citizen/ComplaintDetail'
import { Home } from './screens/citizen/Home'
import { MyReports } from './screens/citizen/MyReports'
import { Nearby } from './screens/citizen/Nearby'
import { Profile } from './screens/citizen/Profile'
import { ReportFlow } from './screens/citizen/ReportFlow'
import { MonitorDashboard } from './screens/monitor/MonitorDashboard'
import { WatchScreen } from './screens/monitor/WatchScreen'
import { OfficialComplaint } from './screens/official/OfficialComplaint'
import { OfficialDashboard } from './screens/official/OfficialDashboard'

// dev-only review pages; import.meta.env.DEV is false in a production build,
// so these imports are dropped and the routes do not exist there
const IllustrationsPage = import.meta.env.DEV ? lazy(() => import('./dev/IllustrationsPage')) : null

/* --------------------------------------------------------------- splash */

function Splash() {
  return (
    <div role="status" className="flex flex-1 flex-col items-center justify-center gap-5 bg-card px-screen">
      <SplashIllustration className="w-full max-w-[17rem]" />
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: dur.base }}>
        <Wordmark className="scale-125" />
      </motion.div>
      <div className="h-1 w-24 overflow-hidden rounded-full bg-line" aria-hidden>
        <div className="loader-bar size-full" />
      </div>
      <span className="sr-only">Loading CivicLens…</span>
    </div>
  )
}

/* --------------------------------------------------------------- guards */

function RequireRole({ role, children }: { role: Role; children: React.ReactNode }) {
  const { ready, session, role: mine } = useAuth()
  if (!ready) return <Splash />
  if (!session) return <Navigate to="/login" replace />
  if (mine && mine !== role) return <Navigate to={mine === 'official' ? '/official' : '/app'} replace />
  return <>{children}</>
}

function Landing() {
  const { ready, session, role, onboarded, pendingEmail } = useAuth()
  if (!ready) return <Splash />
  if (session) return <Navigate to={role === 'official' ? '/official' : '/app'} replace />
  if (pendingEmail) return <Navigate to="/verify" replace />
  return <Navigate to={onboarded ? '/login' : '/onboarding'} replace />
}

function GuestOnly({ children }: { children: React.ReactNode }) {
  const { ready, session, role } = useAuth()
  if (!ready) return <Splash />
  if (session) return <Navigate to={role === 'official' ? '/official' : '/app'} replace />
  return <>{children}</>
}

/* --------------------------------------------------------------- layout */

/** The citizen tab screens share one layout route, so the tab bar stays
 *  mounted (and its active pill can glide) while the content cross-fades. */
function CitizenTabs() {
  const { pathname } = useLocation()
  const unread = useHasUnread()
  // keep the element: an exiting copy must not re-render the new route
  const outlet = useOutlet()
  return (
    <RequireRole role="citizen">
      <div className="flex min-h-0 flex-1 flex-col">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={pathname}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: dur.fast } }}
            transition={{ duration: dur.base, ease }}
            className="flex min-h-0 flex-1 flex-col"
          >
            {outlet}
          </motion.div>
        </AnimatePresence>
        <StatusNotifier />
        <TabBar reportsBadge={unread} />
      </div>
    </RequireRole>
  )
}

/** The official queue, with the officials' tab bar (Queue, Live watch, Account). */
function OfficialTabs() {
  return (
    <RequireRole role="official">
      <div className="flex min-h-0 flex-1 flex-col">
        <Outlet />
        <OfficialTabBar />
      </div>
    </RequireRole>
  )
}

const CITIZEN_TABS = ['/app', '/app/nearby', '/app/reports', '/app/profile']

/* ------------------------------------------------------------------ app */

export default function App() {
  const location = useLocation()
  // tab screens share one key, so switching tabs does not remount the tab bar
  const routeKey = CITIZEN_TABS.includes(location.pathname) ? 'citizen-tabs' : location.pathname

  return (
    <PhoneFrame>
      <RouteFocus />
      <AnimatePresence mode="wait" initial={false}>
        <Routes location={location} key={routeKey}>
          <Route path="/" element={<Landing />} />

          <Route
            path="/onboarding"
            element={
              <GuestOnly>
                <Onboarding />
              </GuestOnly>
            }
          />
          <Route
            path="/signup"
            element={
              <GuestOnly>
                <Signup />
              </GuestOnly>
            }
          />
          <Route path="/verify" element={<VerifyOtp />} />
          <Route
            path="/login"
            element={
              <GuestOnly>
                <Login />
              </GuestOnly>
            }
          />

          {/* ------------------------------------------------- citizen */}
          <Route element={<CitizenTabs />}>
            <Route path="/app" element={<Home />} />
            <Route path="/app/nearby" element={<Nearby />} />
            <Route path="/app/reports" element={<MyReports />} />
            <Route path="/app/profile" element={<Profile />} />
          </Route>
          <Route
            path="/app/report"
            element={
              <RequireRole role="citizen">
                <ReportFlow />
              </RequireRole>
            }
          />
          <Route
            path="/app/complaint/:id"
            element={
              <RequireRole role="citizen">
                <ComplaintDetail />
              </RequireRole>
            }
          />

          {/* ------------------------------------- live watch (CCTV mode) */}
          {/* The camera screen and its dashboard are full-screen: no tab bar,
              because the feed should use the whole phone. */}
          <Route
            path="/app/watch"
            element={
              <RequireRole role="citizen">
                <WatchScreen />
              </RequireRole>
            }
          />
          <Route
            path="/app/watch/:id"
            element={
              <RequireRole role="citizen">
                <MonitorDashboard />
              </RequireRole>
            }
          />

          {/* ------------------------------------------------ official */}
          <Route element={<OfficialTabs />}>
            <Route path="/official" element={<OfficialDashboard />} />
          </Route>
          <Route
            path="/official/complaint/:id"
            element={
              <RequireRole role="official">
                <OfficialComplaint />
              </RequireRole>
            }
          />
          {/* The area official gets the same two screens: alerts are addressed
              to them, so they need the watch and the monitoring dashboard. */}
          <Route
            path="/official/watch"
            element={
              <RequireRole role="official">
                <WatchScreen />
              </RequireRole>
            }
          />
          <Route
            path="/official/watch/:id"
            element={
              <RequireRole role="official">
                <MonitorDashboard />
              </RequireRole>
            }
          />

          {IllustrationsPage && (
            <Route
              path="/dev/illustrations"
              element={
                <Suspense fallback={null}>
                  <IllustrationsPage />
                </Suspense>
              }
            />
          )}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AnimatePresence>
    </PhoneFrame>
  )
}
