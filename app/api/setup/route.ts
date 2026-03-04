import { NextRequest, NextResponse } from "next/server"

/**
 * POST /api/setup
 * Validates all provided API keys before saving them.
 * Keys are stored in Supabase user_prefs as encrypted metadata —
 * they never go in the codebase or env file for multi-tenant use.
 *
 * For single-user / self-hosted: keys go in .env.local / Vercel env vars.
 * For multi-user (friends): each user stores their own keys in their profile row.
 */
export async function POST(req: NextRequest) {
  const { action, ...keys } = await req.json()

  if (action === "validate") {
    const results: Record<string, { ok: boolean; message: string }> = {}

    // Test Supabase
    if (keys.supabaseUrl && keys.supabaseAnonKey) {
      try {
        const res = await fetch(`${keys.supabaseUrl}/rest/v1/`, {
          headers: { apikey: keys.supabaseAnonKey, Authorization: `Bearer ${keys.supabaseAnonKey}` },
        })
        results.supabase = res.status < 500
          ? { ok: true,  message: "Connected" }
          : { ok: false, message: `Status ${res.status}` }
      } catch (e: any) {
        results.supabase = { ok: false, message: "Cannot reach Supabase URL" }
      }
    }

    // Test Google OAuth (just verify client ID format)
    if (keys.googleClientId) {
      const valid = /^\d+-.+\.apps\.googleusercontent\.com$/.test(keys.googleClientId.trim())
      results.google = valid
        ? { ok: true,  message: "Client ID format valid" }
        : { ok: false, message: "Invalid Client ID format" }
    }

    // Test Gemini
    if (keys.geminiKey) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models?key=${keys.geminiKey}`
        )
        results.gemini = res.ok
          ? { ok: true,  message: "Key valid" }
          : { ok: false, message: "Invalid Gemini API key" }
      } catch {
        results.gemini = { ok: false, message: "Cannot reach Gemini API" }
      }
    }

    return NextResponse.json({ results })
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 })
}
