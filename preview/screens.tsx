// Dev-only preview of redesigned citizen screens with sample data (not built, not type-checked).
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import ReactDOM from 'react-dom/client'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'

import '../src/index.css'
import { PhoneFrame } from '../src/components/shell'
import { TabBar } from '../src/components/TabBar'
import { useAuth } from '../src/lib/store'
import type { Complaint } from '../src/lib/types'
import { ComplaintDetail } from '../src/screens/citizen/ComplaintDetail'
import { Home } from '../src/screens/citizen/Home'
import { MyReports } from '../src/screens/citizen/MyReports'
import { Nearby } from '../src/screens/citizen/Nearby'
import { Profile } from '../src/screens/citizen/Profile'

const q = new URLSearchParams(location.search)
const screen = q.get('screen') ?? 'reports' // reports | nearby | detail | profile
const state = q.get('state') ?? 'full' // full | empty | allfixed

const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString()
const base = { department_id: null, title: '', ai_summary: 'A deep pothole across the left lane, about a metre wide.', visual_severity: 3, priority_score: 50, report_count: 1, near_sensitive_place: null, resolved_at: null }
const c = (id: string, p: Partial<Complaint>): Complaint =>
  ({ ...base, id, category: 'pothole', lat: 24.8605, lng: 67.0195, address: 'M.A. Jinnah Road, Saddar, Karachi', final_severity: 3, status: 'submitted', cover_image_url: null, created_at: ago(30), updated_at: ago(2), ...p }) as Complaint

const mine = [
  c('7f3a91c2-0000-0000-0000-000000000001', { final_severity: 4, status: 'in_progress', report_count: 3, cover_image_url: '/samples/road-damage/severe-pothole.jpg', address: 'Burns Road, Saddar, Karachi', lat: 24.858, lng: 67.015, created_at: ago(96), updated_at: ago(3), ai_summary: 'A deep pothole across the left lane, about a metre wide, with loose gravel around the edge.' }),
  c('2b8e44d0-0000-0000-0000-000000000002', { category: 'streetlight', final_severity: 2, status: 'assigned', cover_image_url: null, address: 'Zaibunnisa Street, Saddar, Karachi', lat: 24.856, lng: 67.028, created_at: ago(50), updated_at: ago(20), ai_summary: 'A street light that stays off at night, leaving the corner dark.' }),
  c('9c1d0e77-0000-0000-0000-000000000003', { category: 'pothole', final_severity: 5, status: 'resolved', report_count: 6, cover_image_url: '/samples/road-damage/before-repair.jpg', address: 'Garden Road, Karachi', lat: 24.874, lng: 67.018, created_at: ago(240), updated_at: ago(80), resolved_at: ago(80), ai_summary: 'A long crack breaking up the road edge, wide enough to catch a scooter wheel.' }),
  c('4d2e0f11-0000-0000-0000-000000000004', { category: 'waterlogging', final_severity: 3, status: 'verified', cover_image_url: '/samples/road-damage/medium-crack.jpg', address: 'I.I. Chundrigar Road, Karachi', lat: 24.849, lng: 67.006, created_at: ago(30), updated_at: ago(12), ai_summary: 'Standing water covering one lane after the rain; the road edge is breaking up.' }),
]
const notes = ['Kids walk past here to school every morning, please hurry.', null, 'It has been like this since the rain last week and cars keep swerving into the next lane to avoid it.', null]

useAuth.setState({ ready: true, role: 'citizen', fullName: 'Sana Malik', avatarUrl: null, user: { id: 'demo', email: 'demo@example.com' } as never, session: {} as never })

const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } })
const myRows = (list: Complaint[]) => list.map((m, i) => ({ id: 'r' + i, user_id: 'demo', complaint_id: m.id, image_url: null, lat: m.lat, lng: m.lng, note: notes[i] ?? null, ai_raw: null, created_at: m.created_at, complaint: m }))
if (state === 'empty') qc.setQueryData(['my-reports', 'demo'], [])
else if (state === 'allfixed') qc.setQueryData(['my-reports', 'demo'], myRows(mine.map((m) => ({ ...m, status: 'resolved' as const }))))
else qc.setQueryData(['my-reports', 'demo'], myRows(mine))
qc.setQueryData(['complaints'], state === 'empty' ? [] : mine)

// full detail data for every sample report, so each row opens a real-looking page
const STEPS = ['submitted', 'verified', 'assigned', 'in_progress', 'resolved'] as const
const STEP_NOTES: Record<string, string | null> = { submitted: null, verified: 'An officer checked it on site.', assigned: null, in_progress: 'Crew on site this morning.', resolved: 'Fixed and photographed.' }
qc.setQueryData(['departments'], [{ id: 'd1', name: 'Karachi Roads Department', slug: 'roads' }, { id: 'd2', name: 'KMC Street Lighting', slug: 'lighting' }, { id: 'd3', name: 'Sindh Solid Waste Board', slug: 'waste' }, { id: 'd4', name: 'KWSC Drainage', slug: 'drainage' }])
const DEPT: Record<string, string> = { pothole: 'd1', streetlight: 'd2', garbage: 'd3', waterlogging: 'd4', sewage: 'd4' }
mine.forEach((m, i) => {
  const full = { ...m, department_id: DEPT[m.category] }
  qc.setQueryData(['complaint', m.id], full)
  const upto = STEPS.indexOf(m.status as (typeof STEPS)[number])
  // steps spread evenly from when it was reported to its last update
  const from = Date.parse(m.created_at)
  const to = Date.parse(m.updated_at)
  qc.setQueryData(['status-events', m.id], STEPS.slice(0, upto + 1).map((s, k) => ({
    id: `${m.id}-e${k}`, complaint_id: m.id, status: s, note: STEP_NOTES[s], actor_id: null, image_url: null,
    created_at: new Date(from + ((to - from) * k) / Math.max(1, upto)).toISOString(),
  })))
  const others = m.report_count > 1
    ? [{ id: `${m.id}-n1`, user_id: 'neighbour-1', complaint_id: m.id, image_url: '/samples/road-damage/dangerous-failure.jpg', lat: m.lat, lng: m.lng, note: null, ai_raw: null, created_at: ago(20) },
       { id: `${m.id}-n2`, user_id: 'neighbour-2', complaint_id: m.id, image_url: '/samples/road-damage/hairline-crack.jpg', lat: m.lat, lng: m.lng, note: null, ai_raw: null, created_at: ago(10) }]
    : []
  qc.setQueryData(['complaint-reports', m.id], [{ id: 'r' + i, user_id: 'demo', complaint_id: m.id, image_url: m.cover_image_url, lat: m.lat, lng: m.lng, note: notes[i] ?? null, ai_raw: null, created_at: m.created_at }, ...others])
  qc.setQueryData(['resolutions', m.id], m.status === 'resolved'
    ? [{ id: `${m.id}-z`, complaint_id: m.id, official_id: null, after_image_url: '/samples/road-damage/after-repair.jpg', verification_score: 0.92, verified: true, ai_notes: 'The crack is resurfaced in the after photo.', created_at: m.resolved_at }]
    : [])
})
const done = mine[q.get('status') === 'open' ? 0 : 2]

const start = screen === 'profile' ? '/app/profile' : screen === 'nearby' ? '/app/nearby' : screen === 'detail' ? `/app/complaint/${done.id}` : '/app/reports'
function Tabs() {
  // the tab bar belongs to the tab screens only, as in the app
  return useLocation().pathname.startsWith('/app/complaint') ? null : <TabBar />
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[start]}>
        <PhoneFrame>
          <div className="flex min-h-0 flex-1 flex-col">
            <Routes>
              <Route path="/app" element={<Home />} />
              <Route path="/app/reports" element={<MyReports />} />
              <Route path="/app/nearby" element={<Nearby />} />
              <Route path="/app/profile" element={<Profile />} />
              <Route path="/app/complaint/:id" element={<ComplaintDetail />} />
            </Routes>
            <Tabs />
          </div>
        </PhoneFrame>
      </MemoryRouter>
    </QueryClientProvider>
  </React.StrictMode>,
)
