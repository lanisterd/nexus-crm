import { NextRequest, NextResponse } from "next/server"
import { createServerSupabaseClient } from "@/lib/supabase"
import { fetchAllGoogleContacts } from "@/lib/google"

export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const tokens = user.user_metadata
  if (!tokens.google_access_token)
    return NextResponse.json({ error: "Google not connected — please sign in with Google first" }, { status: 400 })

  try {
    const googleContacts = await fetchAllGoogleContacts(tokens.google_access_token, tokens.google_refresh_token)

    const { data: existing } = await supabase
      .from("contacts")
      .select("google_resource_name, email")
      .eq("user_id", user.id)

    const existingRNs    = new Set(existing?.map(c => c.google_resource_name).filter(Boolean))
    const existingEmails = new Set(existing?.map(c => c.email).filter(Boolean))

    const newContacts = googleContacts.filter(c =>
      c.first_name &&
      !existingRNs.has(c.google_resource_name) &&
      (!c.email || !existingEmails.has(c.email))
    )

    return NextResponse.json({
      total_in_google: googleContacts.length,
      already_in_nexus: googleContacts.length - newContacts.length,
      new_to_assign: newContacts.length,
      contacts: newContacts,
    })
  } catch (err: any) {
    console.error("Sync error:", err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
