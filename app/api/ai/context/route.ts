import { NextRequest, NextResponse } from "next/server"
import { createServerSupabaseClient } from "@/lib/supabase"
import { generateMemorySummary, generateContextSnapshot } from "@/lib/ai"
import type { Contact, MemoryEntry } from "@/types"

export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { contact_id, action, content } = await req.json()

  const { data: contact } = await supabase.from("contacts").select("*").eq("id", contact_id).single()
  if (!contact) return NextResponse.json({ error: "Contact not found" }, { status: 404 })

  const { data: memories } = await supabase
    .from("memory_entries")
    .select("*")
    .eq("contact_id", contact_id)
    .order("created_at", { ascending: false })
    .limit(10)

  if (action === "summarize") {
    const summary = await generateMemorySummary(contact as Contact, content, (memories ?? []) as MemoryEntry[])
    const { data: entry } = await supabase.from("memory_entries").insert({
      contact_id, user_id: user.id,
      type: "ai_summary", content: summary, ai_generated: true,
      interaction_date: new Date().toISOString().slice(0, 10),
    }).select().single()
    return NextResponse.json({ entry, summary })
  }

  if (action === "context_snapshot") {
    const snapshot = await generateContextSnapshot(contact as Contact, (memories ?? []) as MemoryEntry[])
    const { data: entry } = await supabase.from("memory_entries").insert({
      contact_id, user_id: user.id,
      type: "context_snapshot", content: snapshot, ai_generated: true,
    }).select().single()
    return NextResponse.json({ entry, snapshot })
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 })
}
