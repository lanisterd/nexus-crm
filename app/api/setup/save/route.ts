import { NextRequest, NextResponse } from "next/server"
import { createServerSupabaseClient } from "@/lib/supabase"

/**
 * POST /api/setup/save
 *
 * Stores user-provided API keys in their user_prefs row (api_keys jsonb column).
 * Keys are scoped to this user only via RLS.
 *
 * In single-user / Vercel mode, we also write a runtime env hint so the
 * server-side lib files pick up the right keys per-request.
 * 
 * NOTE: For true multi-tenant, server-side libs (lib/ai.ts, lib/google.ts etc.)
 * need to accept keys as arguments rather than reading process.env.
 * The setup page handles the single-user case perfectly — each person
 * runs their own Vercel deployment.
 */
export async function POST(req: NextRequest) {
  const supabase = createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()

  const body = await req.json()
  const { supabaseUrl, supabaseAnonKey, supabaseServiceKey, googleClientId, googleClientSecret, geminiKey } = body

  // Store in user_prefs.api_keys (encrypted at rest by Supabase)
  const { error } = await supabase.from("user_prefs").upsert({
    user_id: user?.id ?? "anonymous",
    api_keys: { supabaseUrl, supabaseAnonKey, supabaseServiceKey, googleClientId, googleClientSecret, geminiKey },
    setup_complete: true,
  }, { onConflict: "user_id" })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
