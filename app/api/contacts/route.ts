import { NextRequest, NextResponse } from "next/server"
import { createServerSupabaseClient } from "@/lib/supabase"
import { calcNextDueDate } from "@/lib/reminders"
import type { Layer } from "@/types"

export async function GET(req: NextRequest) {
  const supabase = createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const page    = parseInt(searchParams.get("page")  ?? "1")
  const limit   = parseInt(searchParams.get("limit") ?? "50")
  const layer   = searchParams.get("layer")
  const search  = searchParams.get("search")
  const dueSoon = searchParams.get("due_soon") === "true"
  const offset  = (page - 1) * limit

  let query = supabase
    .from("contacts")
    .select("*", { count: "exact" })
    .eq("user_id", user.id)
    .order("next_due_at", { ascending: true })
    .range(offset, offset + limit - 1)

  if (layer)   query = query.eq("layer", layer)
  if (dueSoon) query = query.lte("next_due_at", new Date(Date.now() + 7 * 86400000).toISOString())
  if (search)  query = query.or(
    `first_name.ilike.%${search}%,last_name.ilike.%${search}%,email.ilike.%${search}%,company.ilike.%${search}%`
  )

  const { data, error, count } = await query
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ contacts: data, total: count, page, limit })
}

export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const body = await req.json()
  const { data: prefs } = await supabase.from("user_prefs").select("cadence_overrides").eq("user_id", user.id).single()
  const overrides = (prefs?.cadence_overrides ?? {}) as Partial<Record<Layer, number>>

  const contact = {
    ...body,
    user_id:           user.id,
    next_due_at:       calcNextDueDate(body.layer as Layer, overrides).toISOString(),
    last_contacted_at: new Date().toISOString(),
  }

  const { data, error } = await supabase.from("contacts").insert(contact).select().single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data, { status: 201 })
}

export async function PATCH(req: NextRequest) {
  const supabase = createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id, ...updates } = await req.json()
  const { data, error } = await supabase
    .from("contacts")
    .update(updates)
    .eq("id", id)
    .eq("user_id", user.id)
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}

export async function DELETE(req: NextRequest) {
  const supabase = createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await req.json()
  const { error } = await supabase.from("contacts").delete().eq("id", id).eq("user_id", user.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
