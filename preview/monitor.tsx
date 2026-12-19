// Dev-only: the real monitor screens with /api/monitoring faked in the page.
// No camera starts (use ?screen=watch which opens in demo mode), nothing is sent.
//   ?screen=dash      dashboard with a graded, alerted watch
//   ?screen=empty     dashboard with nothing watched
//   ?screen=watch     the watch console in demo mode
import React from 'react'
import ReactDOM from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

import '../src/index.css'
import { PhoneFrame } from '../src/components/shell'
import { useAuth } from '../src/lib/store'
import { MonitorDashboard } from '../src/screens/monitor/MonitorDashboard'
import { WatchScreen } from '../src/screens/monitor/WatchScreen'

const q = new URLSearchParams(location.search)
const screen = q.get('screen') ?? 'dash'
const now = Date.now()
const D = 86_400_000
const iso = (t: number) => new Date(t).toISOString()
const simNow = now + 40 * D // the sim clock runs ahead of real time

const grader = {
  asset_type: 'road', damage_type: 'pothole', severity: 'severe', est_length_cm: 60, est_width_mm: 45,
  size_reference_available: false, spreading_signs: true, water_present: true, confidence: 0.86,
  reasons: ['Open pothole with broken edges', 'Standing water in the hole', 'Cracks spreading from the rim'],
}
const estimate = {
  window_min_days: 60, window_max_days: 120, confidence: 0.72, reasons: ['Water speeds up the damage', 'Heavy vehicles seen'],
  base_min_days: 90, base_max_days: 180, log_only: false, severity: 'severe', asset_type: 'road',
  factors: [{ name: 'water', multiplier: 0.8, why: 'Water in the damage' }, { name: 'traffic', multiplier: 0.85, why: 'Heavy vehicles in view' }],
}
const monitor = {
  id: 'm1', owner_id: 'demo', label: 'Burns Road, Saddar', asset_type: 'road', lat: 24.858, lng: 67.015, address: 'Burns Road, Saddar, Karachi',
  department_id: null, mode: 'demo', status: 'alerted', severity: 'severe', estimate, detected_sim_at: iso(simNow - 70 * D),
  check_interval_seconds: 3600, next_check_at: null, frames_screened: 128, grades_run: 6, created_at: iso(now - 3 * D), updated_at: iso(now),
}
const obs = [
  { id: 'o2', monitor_id: 'm1', source: 'sample', image_url: '/samples/road-damage/severe-pothole.jpg', screener: null, grader, estimate, verification: null, severity: 'severe', heavy_vehicle_count: 2, sim_time: iso(simNow - 2 * D), created_at: iso(now - 600_000) },
  { id: 'o1', monitor_id: 'm1', source: 'screener', image_url: null, screener: { damage_present: true, asset_type: 'road', damage_type: 'pothole', heavy_vehicle_count: 3, needs_grading: true }, grader: null, estimate: null, verification: null, severity: null, heavy_vehicle_count: 3, sim_time: iso(simNow - 3 * D), created_at: iso(now - 900_000) },
]
const alert = (id: string, kind: string, due: number, sent: boolean, title: string, body: string) => ({
  id, monitor_id: 'm1', observation_id: 'o2', kind, severity: 'severe', title, body, image_url: null,
  due_at: iso(due), sent_at: sent ? iso(due) : null, cancelled_at: null, created_at: iso(now - D),
})
const alerts = [
  alert('a1', 'detected', simNow - 70 * D, true, 'Severe pothole found on Burns Road', 'The grader found a severe pothole. It may get worse in 2 to 4 months.'),
  alert('a2', 'reminder_50', simNow - 10 * D, true, 'Halfway through the repair window', 'Burns Road pothole: about half the window has gone.'),
  alert('a3', 'reminder_85', simNow + 32 * D, false, 'Repair window nearly over', ''),
  alert('a4', 'overdue', simNow + 50 * D, false, 'Repair overdue', ''),
]
const clock = { sim_now: iso(simNow), speed: 43200, paused: false, epoch_real: iso(now), epoch_sim: iso(simNow) }

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } })
const realFetch = window.fetch.bind(window)
window.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  const method = (init?.method ?? 'GET').toUpperCase()
  if (!url.includes('/api/monitoring')) return realFetch(input, init)
  const path = url.split('/api/monitoring')[1].split('?')[0]
  if (path === '/config') {
    const samples = (await (await realFetch('/samples/road-damage/samples.json')).json()).samples
    return json({
      asset_types: ['road', 'bridge', 'wall', 'pipe', 'pole', 'building', 'other'], severities: ['minor', 'medium', 'severe', 'dangerous'],
      base_windows: {}, asset_factors: {}, intervals: { live: {}, demo: {} }, frame_interval_ms: { live: 10000, demo: 4000 },
      speeds: [{ value: 1, label: 'Real time' }, { value: 3600, label: '1 hour a second' }, { value: 43200, label: '1 month a minute' }],
      samples, models: { screener: 'Haiku (screener)', grader: 'Sonnet (grader)', available: true }, demo_default_speed: 43200, hairline_width_mm: 0.3,
    })
  }
  if (path === '/clock') return json(clock)
  if (path === '/tick') return json({ sim_now: clock.sim_now, sent: [], due_checks: [] })
  if (path === '/monitors' && method === 'GET') return json(screen === 'empty' ? [] : [monitor])
  if (path === '/monitors' && method === 'POST') return json(monitor)
  if (/^\/monitors\/[^/]+$/.test(path)) return json({ monitor, observations: obs, alerts })
  if (path.endsWith('/state')) return json(monitor)
  if (path.endsWith('/sample')) {
    await new Promise((r) => setTimeout(r, 1800))
    return json({ grader, estimate, observation_id: 'o3', monitor, alerts })
  }
  return json({ detail: 'Not mocked in the preview' }, 404)
}

useAuth.setState({ ready: true, role: 'citizen', fullName: 'Sana Malik', avatarUrl: null, user: { id: 'demo', email: 'demo@example.com' } as never, session: {} as never })

const start = screen === 'watch' ? '/app/watch?mode=demo' : screen === 'empty' ? '/dash' : '/app/watch/m1'
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MemoryRouter initialEntries={[start]}>
      <PhoneFrame>
        <Routes>
          <Route path="/app/watch" element={<WatchScreen />} />
          <Route path="/app/watch/:id" element={<MonitorDashboard />} />
          <Route path="/dash" element={<MonitorDashboard />} />
          <Route path="*" element={<p className="p-6">Left the preview</p>} />
        </Routes>
      </PhoneFrame>
    </MemoryRouter>
  </React.StrictMode>,
)
