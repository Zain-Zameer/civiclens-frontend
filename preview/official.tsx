// Dev-only: the real official screens with sample data and a faked server,
// so nothing reaches the backend. ?verify=fail makes the photo check refuse.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import ReactDOM from 'react-dom/client'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { Toaster } from 'sonner'

import '../src/index.css'
import { PhoneFrame } from '../src/components/shell'
import { OfficialTabBar } from '../src/components/TabBar'
import { useAuth } from '../src/lib/store'
import { supabase } from '../src/lib/supabase'
import type { Complaint } from '../src/lib/types'
import { OfficialComplaint } from '../src/screens/official/OfficialComplaint'
import { OfficialDashboard } from '../src/screens/official/OfficialDashboard'

const q = new URLSearchParams(location.search)
const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString()
const school = { checked: true, found: true, radius_m: 200, boost: 1, items: [{ kind: 'school', name: 'Saddar Boys School', distance_m: 90 }, { kind: 'hospital', name: 'Civil Hospital', distance_m: 160 }] }
const none = { checked: true, found: false, radius_m: 200, boost: 0, items: [] }
const base = { title: '', resolved_at: null, priority_score: 50, report_count: 1, near_sensitive_place: none, cover_image_url: null }
const c = (id: string, p: Partial<Complaint>): Complaint =>
  ({ ...base, id, category: 'pothole', department_id: 'd1', ai_summary: 'A deep pothole across the left lane, about a metre wide.', lat: 24.8605, lng: 67.0195, address: 'M.A. Jinnah Road, Saddar, Karachi', visual_severity: 3, final_severity: 3, status: 'submitted', created_at: ago(30), updated_at: ago(2), ...p }) as Complaint

const rows: Complaint[] = [
  c('a1000000-0000-0000-0000-000000000001', { final_severity: 5, visual_severity: 5, priority_score: 95, report_count: 6, status: 'assigned', near_sensitive_place: school as never, cover_image_url: '/samples/road-damage/dangerous-failure.jpg', address: 'Burns Road, Saddar, Karachi', created_at: ago(300), lat: 24.858, lng: 67.015 }),
  c('a1000000-0000-0000-0000-000000000002', { final_severity: 4, visual_severity: 4, priority_score: 81, report_count: 3, status: 'in_progress', cover_image_url: '/samples/road-damage/severe-pothole.jpg', address: 'Zaibunnisa Street, Saddar, Karachi', created_at: ago(90), lat: 24.856, lng: 67.028 }),
  c('a1000000-0000-0000-0000-000000000003', { category: 'garbage', department_id: 'd3', final_severity: 3, priority_score: 60, ai_summary: 'Rubbish spilling onto the pavement next to the bus stop.', address: 'Garden Road, Karachi', lat: 24.874, lng: 67.018 }),
  c('a1000000-0000-0000-0000-000000000004', { category: 'streetlight', department_id: 'd2', final_severity: 2, visual_severity: 2, priority_score: 40, status: 'verified', cover_image_url: null, ai_summary: 'A street light that stays off at night.', address: 'Clifton Block 5, Karachi', lat: 24.82, lng: 67.03 }),
  c('a1000000-0000-0000-0000-000000000005', { final_severity: 4, priority_score: 70, status: 'resolved', cover_image_url: '/samples/road-damage/before-repair.jpg', created_at: ago(240), resolved_at: ago(60), updated_at: ago(60), address: 'I.I. Chundrigar Road, Karachi', lat: 24.849, lng: 67.006 }),
]
const STEPS = ['submitted', 'verified', 'assigned', 'in_progress', 'resolved'] as const

useAuth.setState({ ready: true, role: 'official', fullName: 'Officer Imran Qureshi', avatarUrl: null, user: { id: 'off', email: 'official@civiclens.app' } as never, session: {} as never })

const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } })
qc.setQueryData(['complaints'], rows)
qc.setQueryData(['departments'], [
  { id: 'd1', slug: 'roads', name: 'Karachi Roads Department', icon: null },
  { id: 'd2', slug: 'lighting', name: 'KMC Street Lighting', icon: null },
  { id: 'd3', slug: 'waste', name: 'Sindh Solid Waste Management Board', icon: null },
])
rows.forEach((m) => {
  qc.setQueryData(['complaint', m.id], m)
  const upto = STEPS.indexOf(m.status as (typeof STEPS)[number])
  const from = Date.parse(m.created_at)
  const to = Date.parse(m.updated_at)
  const ev = STEPS.slice(0, upto + 1).map((s, k) => ({ id: `${m.id}-${k}`, complaint_id: m.id, status: s, note: s === 'verified' ? 'Checked on site.' : null, actor_id: null, image_url: null, created_at: new Date(from + ((to - from) * k) / Math.max(1, upto)).toISOString() }))
  if (m.id.endsWith('2')) ev.push({ id: `${m.id}-f`, complaint_id: m.id, status: 'in_progress', note: 'AI verification failed — the pothole is still visible in the after photo.', actor_id: null, image_url: null, created_at: ago(1) })
  qc.setQueryData(['status-events', m.id], ev)
  qc.setQueryData(['complaint-reports', m.id], m.cover_image_url ? [
    { id: `${m.id}-r1`, user_id: 'u1', complaint_id: m.id, image_url: m.cover_image_url, lat: m.lat, lng: m.lng, note: 'Kids walk past here every morning.', ai_raw: null, created_at: m.created_at },
    ...(m.report_count > 1 ? [{ id: `${m.id}-r2`, user_id: 'u2', complaint_id: m.id, image_url: '/samples/road-damage/medium-crack.jpg', lat: m.lat, lng: m.lng, note: null, ai_raw: null, created_at: ago(20) }] : []),
  ] : [])
  qc.setQueryData(['resolutions', m.id], m.status === 'resolved' ? [{ id: 'z', complaint_id: m.id, official_id: null, after_image_url: '/samples/road-damage/after-repair.jpg', verification_score: 0.9, verified: true, ai_notes: 'The road is resurfaced in the after photo.', created_at: m.resolved_at }] : [])
})

// fake server: status changes, photo check, force-resolve
const realFetch = window.fetch.bind(window)
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } })
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
window.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  const m = url.match(/\/api\/complaints\/([^/]+)\/(status|verify|force-resolve)/)
  if (m) {
    await wait(m[2] === 'verify' ? 2000 : 600)
    const row = rows.find((r) => r.id === m[1])!
    if (m[2] === 'verify') {
      const ok = q.get('verify') !== 'fail'
      return json({ verified: ok, verification_score: ok ? 0.88 : 0.31, issue_confidence: ok ? 0.08 : 0.72, same_place_similarity: ok ? 0.83 : 0.7, ai_notes: ok ? 'The pothole is filled and sealed.' : 'The pothole is still visible.', after_image_url: '/samples/road-damage/after-repair-same-spot.jpg', complaint: row })
    }
    return json(row)
  }
  // keep the sample data: refreshes from Supabase never answer in this preview
  if (url.includes('/rest/v1/') || url.includes('/realtime/')) return new Promise<Response>(() => {})
  return realFetch(input, init)
}

// supabase-js captured fetch before our mock: hold its REST calls here too
;(supabase as unknown as { rest: { fetch: typeof fetch } }).rest.fetch = () => new Promise<Response>(() => {})

function Tabs() {
  return useLocation().pathname.startsWith('/official/complaint') ? null : <OfficialTabBar />
}

const start = q.get('id') ? `/official/complaint/${rows[Number(q.get('id')) - 1].id}` : '/official'
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[start]}>
        <PhoneFrame>
          <div className="flex min-h-0 flex-1 flex-col">
            <Routes>
              <Route path="/official" element={<OfficialDashboard />} />
              <Route path="/official/complaint/:id" element={<OfficialComplaint />} />
            </Routes>
            <Tabs />
          </div>
          <Toaster position="top-center" />
        </PhoneFrame>
      </MemoryRouter>
    </QueryClientProvider>
  </React.StrictMode>,
)
