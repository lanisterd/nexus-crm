import { NextRequest, NextResponse } from "next/server"

export async function POST(req: NextRequest) {
  const { supabaseUrl, supabaseAnonKey, googleClientId, geminiKey } = await req.json()
  const results: Record<string, { ok: boolean; msg: string }> = {}

  if (supabaseUrl && supabaseAnonKey) {
    try {
      const r = await fetch(`${supabaseUrl.replace(/\/$/, "")}/rest/v1/`, {
        headers: { apikey: supabaseAnonKey, Authorization: `Bearer ${supabaseAnonKey}` },
        signal: AbortSignal.timeout(6000),
      })
      results.supabase = r.status < 500
        ? { ok: true,  msg: "Connected" }
        : { ok: false, msg: `HTTP ${r.status} — check URL or anon key` }
    } catch {
      results.supabase = { ok: false, msg: "Cannot reach Supabase — check URL" }
    }
  }

  if (googleClientId) {
    const valid = /^\d{10,}-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(googleClientId.trim())
    results.google = valid
      ? { ok: true,  msg: "Format valid" }
      : { ok: false, msg: "Doesn't look like a valid Client ID" }
  }

  if (geminiKey) {
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${geminiKey}`,
        { signal: AbortSignal.timeout(6000) }
      )
      results.gemini = r.ok
        ? { ok: true,  msg: "Key valid" }
        : { ok: false, msg: "Invalid key — check aistudio.google.com" }
    } catch {
      results.gemini = { ok: false, msg: "Cannot reach Gemini API" }
    }
  }

  return NextResponse.json({ results })
}
