import { NextRequest, NextResponse } from "next/server"
import { createServerSupabaseClient } from "@/lib/supabase"
import { calcNextDueDate } from "@/lib/reminders"
import type { Layer } from "@/types"

export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { contact_id } = await req.json()

  const { data: contact } = await supabase
    .from("contacts").select("layer").eq("id", contact_id).single()
  if (!contact) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const { data: prefs } = await supabase.from("user_prefs").select("cadence_overrides").eq("user_id", user.id).single()
  const overrides = (prefs?.cadence_overrides ?? {}) as Partial<Record<Layer, number>>

  const nextDue = calcNextDueDate(contact.layer as Layer, overrides)

  const { data, error } = await supabase
    .from("contacts")
    .update({
      last_contacted_at: new Date().toISOString(),
      next_due_at:       nextDue.toISOString(),
      snoozed_until:     null,
    })
    .eq("id", contact_id)
    .eq("user_id", user.id)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}
