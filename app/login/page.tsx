"use client"
import { getAuthUrl } from "@/lib/google"
import { useSearchParams } from "next/navigation"
import { Suspense } from "react"

function LoginContent() {
  const params = useSearchParams()
  const error = params.get("error")

  const handleGoogleLogin = () => {
    window.location.href = "/api/auth/google"
  }

  const errorMessages: Record<string, string> = {
    google_denied:     "Google sign-in was cancelled.",
    not_authenticated: "Please sign in first.",
    oauth_failed:      "OAuth failed — check your Google credentials.",
  }

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-10">
          <div className="font-serif text-5xl text-ink mb-2">Nexus</div>
          <div className="text-ink-3 text-xs tracking-widest uppercase font-semibold">Personal CRM</div>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-8 shadow-sm">
          <h1 className="font-serif text-2xl text-ink mb-2">Welcome back</h1>
          <p className="text-ink-2 text-sm mb-8 leading-relaxed">
            Connect your Google account to sync contacts and start managing your network.
          </p>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-red-700 text-sm mb-5">
              {errorMessages[error] ?? "Something went wrong. Please try again."}
            </div>
          )}

          <button
            onClick={handleGoogleLogin}
            className="w-full flex items-center justify-center gap-3 bg-surface border border-border-2 rounded-xl px-5 py-3.5 text-sm font-semibold text-ink hover:bg-surface-2 transition-all hover:shadow-sm"
          >
            <svg width="18" height="18" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.47 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            Sign in with Google
          </button>

          <p className="text-center text-ink-3 text-xs mt-5 leading-relaxed">
            We request access to your Google Contacts to enable 2-way sync. Your data stays private.
          </p>
        </div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-bg" />}>
      <LoginContent />
    </Suspense>
  )
}
