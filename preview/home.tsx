// Dev-only preview of the citizen Home with sample data, so the design can be
// checked without signing in. Not part of the app build (vite builds only
// index.html) and not type-checked by `tsc` (outside src/).
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import ReactDOM from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'

import '../src/index.css'
import { PhoneFrame } from '../src/components/shell'
import { TabBar } from '../src/components/TabBar'
import { useAuth } from '../src/lib/store'
import type { Complaint } from '../src/lib/types'
import { Home } from '../src/screens/citizen/Home'

const q = new URLSearchParams(location.search)
const state = q.get('state') ?? 'full' // full | empty
if (q.get('dark')) document.documentElement.classList.add('dark')
if (q.get('large')) document.documentElement.dataset.textSize = 'large'

const ago = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString()
const base = { department_id: null, title: '', ai_summary: '', visual_severity: 3, priority_score: 50, report_count: 1, near_sensitive_place: null, resolved_at: null }
const c = (id: string, p: Partial<Complaint>): Complaint =>
  ({ ...base, id, category: 'pothole', lat: 24.8605, lng: 67.0195, address: 'M.A. Jinnah Road, Saddar, Karachi', final_severity: 3, status: 'submitted', cover_image_url: null, created_at: ago(30), updated_at: ago(2), ...p }) as Complaint

const mine = [
  c('7f3a91c2-0000-0000-0000-000000000001', { category: 'pothole', final_severity: 4, status: 'in_progress', cover_image_url: '/onboarding/report.jpg', address: 'Burns Road, Saddar, Karachi', lat: 24.858, lng: 67.015, updated_at: ago(3) }),
  c('2b8e44d0-0000-0000-0000-000000000002', { category: 'streetlight', final_severity: 2, status: 'assigned', address: 'Zaibunnisa Street, Saddar, Karachi', lat: 24.856, lng: 67.028 }),
  c('9c1d0e77-0000-0000-0000-000000000003', { category: 'garbage', final_severity: 5, status: 'resolved', address: 'Garden Road, Karachi', lat: 24.874, lng: 67.018, updated_at: ago(80) }),
]
const city = [...mine, c('aa', { category: 'waterlogging', final_severity: 3, lat: 24.849, lng: 67.006, address: 'I.I. Chundrigar Road, Karachi' }), c('bb', { category: 'sewage', final_severity: 1, lat: 24.8665, lng: 67.0255, address: 'Lines Area, Karachi' })]

useAuth.setState({ ready: true, role: 'citizen', fullName: q.get('name') ?? 'Sana Malik', avatarUrl: null, user: { id: 'demo', email: 'demo@example.com' } as never, session: {} as never })

const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } })
if (state === 'full' || state === 'empty') {
  qc.setQueryData(['complaints'], city)
  qc.setQueryData(['my-reports', 'demo'], state === 'empty' ? [] : mine.map((m, i) => ({ id: 'r' + i, user_id: 'demo', complaint_id: m.id, image_url: null, lat: m.lat, lng: m.lng, note: null, ai_raw: null, created_at: m.created_at, complaint: m })))
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/app']}>
        <PhoneFrame>
          <div className="flex min-h-0 flex-1 flex-col">
            <Home />
            <TabBar reportsBadge />
          </div>
        </PhoneFrame>
      </MemoryRouter>
    </QueryClientProvider>
  </React.StrictMode>,
)
