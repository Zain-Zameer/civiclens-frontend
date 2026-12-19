// Dev-only: the real ReportFlow with the server and address lookup faked, so
// no photo, AI call or report reaches the backend. ?dup=1 adds a duplicate,
// ?fail=1 makes the check fail.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import ReactDOM from 'react-dom/client'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

import '../src/index.css'
import { PhoneFrame } from '../src/components/shell'
import { useAuth } from '../src/lib/store'
import { ReportFlow } from '../src/screens/citizen/ReportFlow'

const q = new URLSearchParams(location.search)
const realFetch = window.fetch.bind(window)
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

window.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  if (url.includes('nominatim')) return json({ display_name: 'Burns Road, Saddar, Karachi' })
  if (url.includes('/api/analyze')) {
    await wait(2200)
    if (q.get('fail')) return json({ detail: 'The AI service is busy. Try again in a moment.' }, 503)
    return json({
      accepted: true, analysis_id: 'a1', category: 'pothole', category_label: 'Pothole', confidence: 0.93,
      department_slug: 'roads', department_id: 'd1', department_name: 'Karachi Roads Department',
      visual_severity: 4, severity_expected: 3.8, severity_distribution: [0, 0.05, 0.2, 0.5, 0.25], coverage: 0.72,
      final_severity: 4, priority_score: 81, boosts: { reports: 0, age: 0, sensitive: 1 },
      near_sensitive_place: { checked: true, found: true, radius_m: 200, boost: 1, items: [{ kind: 'school', name: 'Saddar Boys School', distance_m: 90 }] },
      sensitive_label: 'school', report_count: q.get('dup') ? 3 : 1, explanation: '', image_url: '', lat: 24.858, lng: 67.015, scores: {},
      duplicate: q.get('dup') ? { complaint_id: 'c0', report_count: 2, similarity: 0.91, distance_m: 14 } : null,
    })
  }
  if (url.includes('/api/reports') && init?.method === 'POST') {
    await wait(700)
    return json({
      merged: !!q.get('dup'),
      complaint: {
        id: '7f3a91c2-0000-0000-0000-000000000001', category: 'pothole', department_id: 'd1', title: '', ai_summary: '',
        lat: 24.858, lng: 67.015, address: 'Burns Road, Saddar, Karachi', visual_severity: 4, final_severity: 4, priority_score: 81,
        report_count: q.get('dup') ? 3 : 1, status: 'submitted', near_sensitive_place: null, cover_image_url: null,
        created_at: new Date().toISOString(), updated_at: new Date().toISOString(), resolved_at: null,
      },
    })
  }
  return realFetch(input, init)
}

useAuth.setState({ ready: true, role: 'citizen', fullName: 'Sana Malik', avatarUrl: null, user: { id: 'demo', email: 'demo@example.com' } as never, session: {} as never })

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/app/report']}>
        <PhoneFrame>
          <Routes>
            <Route path="/app/report" element={<ReportFlow />} />
            <Route path="*" element={<p className="p-6">Left the flow</p>} />
          </Routes>
        </PhoneFrame>
      </MemoryRouter>
    </QueryClientProvider>
  </React.StrictMode>,
)
