import { redirect } from "next/navigation"
import { createServerSupabaseClient } from "@/lib/supabase"

export default async function HomePage() {
  const supabase = createServerSupabaseClient()
  const { data: { user } } = await supabase.auth.getUser()

  // Not logged in → check if setup has been done before showing login
  // If no users exist yet (fresh install), go to /setup first
  if (!user) {
    // Check if any user_prefs exist (i.e. someone has completed setup)
    const { count } = await supabase
      .from("user_prefs")
      .select("*", { count: "exact", head: true })
      .eq("setup_complete", true)

    if (!count) redirect("/setup")
    redirect("/login")
  }

  const { data: prefs } = await supabase
    .from("user_prefs")
    .select("onboarding_complete")
    .eq("user_id", user.id)
    .single()

  if (!prefs?.onboarding_complete) redirect("/onboarding")
  redirect("/followups")
}
