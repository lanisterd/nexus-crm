import { NextRequest, NextResponse } from "next/server"
import { createServerSupabaseClient } from "@/lib/supabase"
import { addDays } from "date-fns"

export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { contact_id, days } = await req.json()
  const snoozedUntil = addDays(new Date(), days).toISOString()

  const { data, error } = await supabase
    .from("contacts")
    .update({ snoozed_until: snoozedUntil })
    .eq("id", contact_id)
    .eq("user_id", user.id)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}
