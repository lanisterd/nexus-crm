import { NextRequest, NextResponse } from "next/server"
import { createServerSupabaseClient } from "@/lib/supabase"
import { calcNextDueDate } from "@/lib/reminders"
import type { Layer, GoogleRawContact } from "@/types"

export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { contacts, assignments }: {
    contacts: GoogleRawContact[]
    assignments: { google_resource_name: string; layer: Layer }[]
  } = await req.json()

  const { data: prefs } = await supabase.from("user_prefs").select("cadence_overrides").eq("user_id", user.id).single()
  const overrides = (prefs?.cadence_overrides ?? {}) as Partial<Record<Layer, number>>

  const layerMap = new Map(assignments.map(a => [a.google_resource_name, a.layer]))

  const rows = contacts.map(c => {
    const layer = layerMap.get(c.google_resource_name) ?? "Scouts"
    return {
      user_id:               user.id,
      google_resource_name:  c.google_resource_name,
      first_name:            c.first_name || "Unknown",
      last_name:             c.last_name  || "",
      email:                 c.email,
      phone:                 c.phone,
      company:               c.company,
      role:                  c.role,
      layer,
      tags:                  [] as string[],
      next_due_at:           calcNextDueDate(layer as Layer, overrides).toISOString(),
      last_contacted_at:     new Date().toISOString(),
      google_synced_at:      new Date().toISOString(),
    }
  })

  let inserted = 0
  for (let i = 0; i < rows.length; i += 500) {
    const batch = rows.slice(i, i + 500)
    const { error } = await supabase
      .from("contacts")
      .upsert(batch, { onConflict: "google_resource_name" })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    inserted += batch.length
  }

  await supabase.from("user_prefs").upsert(
    { user_id: user.id, onboarding_complete: true },
    { onConflict: "user_id" }
  )

  return NextResponse.json({ inserted })
}
