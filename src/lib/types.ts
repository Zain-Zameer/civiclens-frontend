export type Role = 'citizen' | 'official'

export type Status =
  | 'submitted'
  | 'verified'
  | 'assigned'
  | 'in_progress'
  | 'resolved'
  | 'rejected'

export type Category = 'pothole' | 'garbage' | 'streetlight' | 'waterlogging' | 'sewage'

export interface Profile {
  id: string
  full_name: string
  role: Role
  avatar_url: string | null
  created_at: string
}

export interface Department {
  id: string
  slug: string
  name: string
  icon: string | null
}

export interface SensitivePlace {
  checked: boolean
  found: boolean
  radius_m: number
  boost: number
  items: { kind: string; name: string; distance_m: number }[]
}

export interface Complaint {
  id: string
  category: Category
  department_id: string | null
  title: string
  ai_summary: string
  lat: number
  lng: number
  address: string | null
  visual_severity: number
  final_severity: number
  priority_score: number
  report_count: number
  status: Status
  near_sensitive_place: SensitivePlace | null
  cover_image_url: string | null
  created_at: string
  updated_at: string
  resolved_at: string | null
}

export interface Report {
  id: string
  user_id: string
  complaint_id: string
  image_url: string | null
  lat: number
  lng: number
  note: string | null
  ai_raw: Record<string, unknown> | null
  created_at: string
}

export interface StatusEvent {
  id: string
  complaint_id: string
  status: Status
  note: string | null
  actor_id: string | null
  image_url: string | null
  created_at: string
}

export interface Resolution {
  id: string
  complaint_id: string
  official_id: string | null
  after_image_url: string | null
  verification_score: number | null
  verified: boolean
  ai_notes: string | null
  created_at: string
}

export interface Analysis {
  accepted: true
  analysis_id: string
  category: Category
  category_label: string
  confidence: number
  department_slug: string
  department_id: string | null
  department_name: string
  visual_severity: number
  severity_expected: number
  severity_distribution: number[]
  coverage: number
  final_severity: number
  priority_score: number
  boosts: { reports: number; age: number; sensitive: number }
  near_sensitive_place: SensitivePlace
  sensitive_label: string
  duplicate: {
    complaint_id: string
    report_count: number
    similarity: number
    distance_m: number
  } | null
  report_count: number
  explanation: string
  image_url: string
  lat: number
  lng: number
  scores: Record<string, number>
}

export interface VerifyResult {
  verified: boolean
  verification_score: number
  issue_confidence: number
  same_place_similarity: number
  ai_notes: string
  after_image_url: string
  complaint: Complaint
}
