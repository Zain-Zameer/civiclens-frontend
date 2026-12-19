import { accessToken } from './supabase'
import type { Analysis, Complaint, Report, VerifyResult } from './types'

// set VITE_API_URL to the backend's Vercel URL in production (no trailing slash needed)
const BASE = ((import.meta.env.VITE_API_URL as string) || 'http://localhost:8000').replace(/\/+$/, '')

export class ApiError extends Error {
  status: number
  detail: unknown
  constructor(status: number, message: string, detail?: unknown) {
    super(message)
    this.status = status
    this.detail = detail
  }
}

function messageFrom(detail: unknown, fallback: string): string {
  if (typeof detail === 'string') return detail
  if (detail && typeof detail === 'object') {
    const d = detail as Record<string, unknown>
    if (typeof d.reason === 'string') return d.reason
    if (typeof d.detail === 'string') return d.detail
    if (typeof d.message === 'string') return d.message
  }
  return fallback
}

/** Shared by `api` below and by `lib/monitoring.ts`: one place that knows the
 *  base URL, the bearer token and how a CivicLens error turns into a sentence. */
export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await accessToken()
  const headers = new Headers(init.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json')

  let res: Response
  try {
    res = await fetch(`${BASE}${path}`, { ...init, headers })
  } catch {
    throw new ApiError(0, 'Cannot reach the CivicLens server. Is the backend running?')
  }

  const text = await res.text()
  const payload = text ? safeJson(text) : null

  if (!res.ok) {
    const detail = (payload as { detail?: unknown } | null)?.detail ?? payload
    throw new ApiError(res.status, messageFrom(detail, `Request failed (${res.status})`), detail)
  }
  return payload as T
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

export const api = {
  health: () => request<{ ok: boolean; model_loaded: boolean }>('/api/health'),

  me: () => request<{ id: string; email: string; role: string; full_name: string }>('/api/me'),

  reverseGeocode: (lat: number, lng: number) =>
    request<{ address: string | null }>(`/api/geocode?lat=${lat}&lng=${lng}`),

  analyze: (file: Blob, lat: number, lng: number) => {
    const fd = new FormData()
    fd.append('image', file, 'report.jpg')
    fd.append('lat', String(lat))
    fd.append('lng', String(lng))
    return request<Analysis>('/api/analyze', { method: 'POST', body: fd })
  },

  submit: (analysis_id: string, note: string | null, address: string | null) =>
    request<{ complaint: Complaint; report: Report; merged: boolean }>('/api/reports', {
      method: 'POST',
      body: JSON.stringify({ analysis_id, note, address }),
    }),

  upvote: (id: string) =>
    request<{ complaint: Complaint; already: boolean; closed: boolean }>(
      `/api/complaints/${id}/upvote`,
      { method: 'POST' },
    ),

  setStatus: (id: string, status: string, note?: string) =>
    request<Complaint>(`/api/complaints/${id}/status`, {
      method: 'POST',
      body: JSON.stringify({ status, note: note ?? null }),
    }),

  verify: (id: string, file: Blob) => {
    const fd = new FormData()
    fd.append('image', file, 'after.jpg')
    return request<VerifyResult>(`/api/complaints/${id}/verify`, { method: 'POST', body: fd })
  },

  forceResolve: (id: string, note?: string) =>
    request<Complaint>(`/api/complaints/${id}/force-resolve`, {
      method: 'POST',
      body: JSON.stringify({ note: note ?? null }),
    }),
}
