import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'

import { supabase } from './supabase'
import type { Complaint, Department, Report, Resolution, StatusEvent } from './types'

/* ------------------------------------------------------------- fetchers */

async function fetchComplaints(): Promise<Complaint[]> {
  const { data, error } = await supabase
    .from('complaints')
    .select(
      'id,category,department_id,title,ai_summary,lat,lng,address,visual_severity,final_severity,priority_score,report_count,status,near_sensitive_place,cover_image_url,created_at,updated_at,resolved_at',
    )
    .order('priority_score', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(500)
  if (error) throw error
  return (data ?? []) as Complaint[]
}

export function useComplaints() {
  return useQuery({ queryKey: ['complaints'], queryFn: fetchComplaints })
}

export function useComplaint(id: string | undefined) {
  return useQuery({
    queryKey: ['complaint', id],
    enabled: !!id,
    queryFn: async (): Promise<Complaint> => {
      const { data, error } = await supabase
        .from('complaints')
        .select(
          'id,category,department_id,title,ai_summary,lat,lng,address,visual_severity,final_severity,priority_score,report_count,status,near_sensitive_place,cover_image_url,created_at,updated_at,resolved_at',
        )
        .eq('id', id!)
        .single()
      if (error) throw error
      return data as Complaint
    },
  })
}

export function useMyReports(userId: string | undefined) {
  return useQuery({
    queryKey: ['my-reports', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('reports')
        .select(
          'id,user_id,complaint_id,image_url,lat,lng,note,created_at,complaint:complaints(id,category,department_id,title,ai_summary,lat,lng,address,visual_severity,final_severity,priority_score,report_count,status,near_sensitive_place,cover_image_url,created_at,updated_at,resolved_at)',
        )
        .eq('user_id', userId!)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as unknown as (Report & { complaint: Complaint | null })[]
    },
  })
}

export function useComplaintReports(complaintId: string | undefined) {
  return useQuery({
    queryKey: ['complaint-reports', complaintId],
    enabled: !!complaintId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('reports')
        .select('id,user_id,complaint_id,image_url,lat,lng,note,ai_raw,created_at')
        .eq('complaint_id', complaintId!)
        .order('created_at', { ascending: true })
      if (error) throw error
      return (data ?? []) as Report[]
    },
  })
}

export function useStatusEvents(complaintId: string | undefined) {
  return useQuery({
    queryKey: ['status-events', complaintId],
    enabled: !!complaintId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('status_events')
        .select('id,complaint_id,status,note,actor_id,image_url,created_at')
        .eq('complaint_id', complaintId!)
        .order('created_at', { ascending: true })
      if (error) throw error
      return (data ?? []) as StatusEvent[]
    },
  })
}

export function useResolutions(complaintId: string | undefined) {
  return useQuery({
    queryKey: ['resolutions', complaintId],
    enabled: !!complaintId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('resolutions')
        .select('id,complaint_id,official_id,after_image_url,verification_score,verified,ai_notes,created_at')
        .eq('complaint_id', complaintId!)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as Resolution[]
    },
  })
}

export function useDepartments() {
  return useQuery({
    queryKey: ['departments'],
    staleTime: 60 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.from('departments').select('id,slug,name,icon').order('name')
      if (error) throw error
      return (data ?? []) as Department[]
    },
  })
}

/* ------------------------------------------------------------- realtime */

type Change = {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE'
  table: string
  new: Record<string, unknown>
  old: Record<string, unknown>
}

/**
 * Subscribe to inserts/updates on the public tables that drive live UI.
 * `onChange` runs for every event; query caches are invalidated for you.
 */
export function useRealtime(
  tables: ('complaints' | 'reports' | 'status_events')[],
  onChange?: (c: Change) => void,
) {
  const qc = useQueryClient()
  const cb = useRef(onChange)
  cb.current = onChange
  const key = tables.join(',')

  useEffect(() => {
    const channel = supabase.channel(`civiclens:${key}:${Math.random().toString(36).slice(2, 8)}`)

    for (const table of tables) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => {
        const change: Change = {
          eventType: payload.eventType as Change['eventType'],
          table,
          new: (payload.new ?? {}) as Record<string, unknown>,
          old: (payload.old ?? {}) as Record<string, unknown>,
        }

        if (table === 'complaints') {
          void qc.invalidateQueries({ queryKey: ['complaints'] })
          const id = (change.new.id ?? change.old.id) as string | undefined
          if (id) void qc.invalidateQueries({ queryKey: ['complaint', id] })
          void qc.invalidateQueries({ queryKey: ['my-reports'] })
        }
        if (table === 'status_events') {
          const id = change.new.complaint_id as string | undefined
          if (id) void qc.invalidateQueries({ queryKey: ['status-events', id] })
          void qc.invalidateQueries({ queryKey: ['resolutions', id] })
        }
        if (table === 'reports') {
          const id = change.new.complaint_id as string | undefined
          if (id) void qc.invalidateQueries({ queryKey: ['complaint-reports', id] })
          void qc.invalidateQueries({ queryKey: ['my-reports'] })
        }

        cb.current?.(change)
      })
    }

    channel.subscribe()
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [key, qc])
}
