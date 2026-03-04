import { NextRequest, NextResponse } from "next/server"
import { getOAuthClient } from "@/lib/google"
import { createServerSupabaseClient } from "@/lib/supabase"

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const code  = searchParams.get("code")
  const error = searchParams.get("error")
  const appUrl = process.env.NEXT_PUBLIC_APP_URL!

  if (error || !code) {
    return NextResponse.redirect(`${appUrl}/login?error=google_denied`)
  }

  try {
    const oauth = getOAuthClient()
    const { tokens } = await oauth.getToken(code)

    const supabase = createServerSupabaseClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      // First-time: sign in via Supabase with Google token
      // For demo: store tokens in user metadata after sign-in
      // In production, pair with Supabase's own Google OAuth provider
      return NextResponse.redirect(`${appUrl}/login?error=not_authenticated`)
    }

    // Store Google tokens in user metadata
    await supabase.auth.updateUser({
      data: {
        google_access_token:  tokens.access_token,
        google_refresh_token: tokens.refresh_token,
        google_token_expiry:  tokens.expiry_date,
      },
    })

    // Check onboarding status
    const { data: prefs } = await supabase
      .from("user_prefs")
      .select("onboarding_complete")
      .eq("user_id", user.id)
      .single()

    const dest = prefs?.onboarding_complete ? "/followups" : "/onboarding"
    return NextResponse.redirect(`${appUrl}${dest}`)
  } catch (err) {
    console.error("Google OAuth callback error:", err)
    return NextResponse.redirect(`${appUrl}/login?error=oauth_failed`)
  }
}
