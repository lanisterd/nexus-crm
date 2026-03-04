export type Layer = "Inner Circle" | "Close Circle" | "Friends" | "Strategic" | "Scouts"

export const LAYERS: Layer[] = ["Inner Circle", "Close Circle", "Friends", "Strategic", "Scouts"]

export const LAYER_COLORS: Record<Layer, string> = {
  "Inner Circle": "#1B1916",
  "Close Circle": "#2E6B2A",
  "Friends":      "#2B5B8A",
  "Strategic":    "#7A5530",
  "Scouts":       "#888480",
}

export const LAYER_CADENCE_DAYS: Record<Layer, number> = {
  "Inner Circle": 7,
  "Close Circle": 14,
  "Friends":      30,
  "Strategic":    90,
  "Scouts":       180,
}

export const LAYER_GOOGLE_TAG: Record<Layer, string> = {
  "Inner Circle": "nexus:inner-circle",
  "Close Circle": "nexus:close-circle",
  "Friends":      "nexus:friends",
  "Strategic":    "nexus:strategic",
  "Scouts":       "nexus:scouts",
}

export interface Contact {
  id: string
  user_id: string
  google_resource_name?: string | null
  first_name: string
  last_name: string
  email?: string | null
  phone?: string | null
  company?: string | null
  role?: string | null
  layer: Layer
  tags: string[]
  last_contacted_at: string | null
  next_due_at: string
  snoozed_until: string | null
  google_synced_at: string | null
  created_at: string
  updated_at: string
}

export interface MemoryEntry {
  id: string
  contact_id: string
  user_id: string
  type: "note" | "interaction" | "ai_summary" | "context_snapshot"
  content: string
  ai_generated: boolean
  interaction_date: string | null
  created_at: string
}

export interface UserPrefs {
  id: string
  user_id: string
  cadence_overrides: Partial<Record<Layer, number>>
  digest_email: string | null
  reminder_time: string
  timezone: string
  onboarding_complete: boolean
  copy_on_open: boolean
  browser_notifs: boolean
}

export interface DueStatus {
  status: "overdue" | "soon" | "ok"
  days: number
  label: string
  urgencyScore: number
}

export type ContactWithDue = Contact & { due: DueStatus }

export interface GoogleRawContact {
  google_resource_name: string
  first_name: string
  last_name: string
  email: string | null
  phone: string | null
  company: string | null
  role: string | null
  detected_layer: Layer | null
}
