import { NextRequest, NextResponse } from "next/server"
import { createServiceClient } from "@/lib/supabase"
import { getDueStatus, buildDigestText } from "@/lib/reminders"
import { generateReminderContext } from "@/lib/ai"
import type { Contact, Layer, MemoryEntry } from "@/types"

export async function GET(req: NextRequest) {
  const secret = req.headers.get("authorization")?.replace("Bearer ", "")
  if (secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const supabase = createServiceClient()
  const { data: users } = await supabase
    .from("user_prefs")
    .select("user_id, digest_email, cadence_overrides")
    .not("digest_email", "is", null)
    .eq("onboarding_complete", true)

  if (!users?.length) return NextResponse.json({ processed: 0 })

  let processed = 0
  for (const prefs of users) {
    try {
      const overrides = (prefs.cadence_overrides ?? {}) as Partial<Record<Layer, number>>
      const sevenDaysOut = new Date(Date.now() + 7 * 86400000).toISOString()

      const { data: contacts } = await supabase
        .from("contacts")
        .select("*")
        .eq("user_id", prefs.user_id)
        .lte("next_due_at", sevenDaysOut)
        .order("next_due_at", { ascending: true })

      if (!contacts?.length) continue

      const overdue = contacts.filter(c => getDueStatus(c as Contact, overrides).status === "overdue")
      const soon    = contacts.filter(c => getDueStatus(c as Contact, overrides).status === "soon")

      if (!overdue.length && !soon.length) continue

      const digestText = buildDigestText(overdue as Contact[], soon as Contact[], overrides)

      await supabase.from("reminder_logs").insert({
        user_id: prefs.user_id,
        channel: "email",
        digest_text: digestText,
      })

      processed++
    } catch (err) {
      console.error(`Cron error for user ${prefs.user_id}:`, err)
    }
  }

  return NextResponse.json({ processed })
}
