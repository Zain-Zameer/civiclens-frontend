import { AnimatePresence, motion } from 'framer-motion'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'

import { PhoneFrame, Wordmark } from './components/shell'
import { TabBar } from './components/TabBar'
import { useAuth } from './lib/store'
import type { Role } from './lib/types'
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

/* --------------------------------------------------------------- splash */

function Splash() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }}>
        <Wordmark className="scale-125" />
      </motion.div>
      <div className="h-1 w-24 overflow-hidden rounded-full bg-line">
        <motion.div
          animate={{ x: ['-100%', '160%'] }}
          transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
          className="h-full w-1/2 rounded-full bg-primary"
        />
      </div>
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

function CitizenShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="flex min-h-0 flex-1 flex-col"
      >
        {children}
      </motion.div>
      <TabBar />
    </div>
  )
}

/* ------------------------------------------------------------------ app */

export default function App() {
  const location = useLocation()

  return (
    <PhoneFrame>
      <AnimatePresence mode="wait" initial={false}>
        <Routes location={location} key={location.pathname}>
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
          <Route
            path="/app"
            element={
              <RequireRole role="citizen">
                <CitizenShell>
                  <Home />
                </CitizenShell>
              </RequireRole>
            }
          />
          <Route
            path="/app/nearby"
            element={
              <RequireRole role="citizen">
                <CitizenShell>
                  <Nearby />
                </CitizenShell>
              </RequireRole>
            }
          />
          <Route
            path="/app/reports"
            element={
              <RequireRole role="citizen">
                <CitizenShell>
                  <MyReports />
                </CitizenShell>
              </RequireRole>
            }
          />
          <Route
            path="/app/profile"
            element={
              <RequireRole role="citizen">
                <CitizenShell>
                  <Profile />
                </CitizenShell>
              </RequireRole>
            }
          />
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
          <Route
            path="/official"
            element={
              <RequireRole role="official">
                <OfficialDashboard />
              </RequireRole>
            }
          />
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

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AnimatePresence>
    </PhoneFrame>
  )
}
