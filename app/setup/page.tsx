"use client"
import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { useRouter } from "next/navigation"
import toast from "react-hot-toast"

// ── Types ─────────────────────────────────────────────────────────────────────
type StepId = "welcome" | "supabase" | "google" | "gemini" | "done"
type KeyStatus = "idle" | "testing" | "ok" | "error"
type ValidationMap = Record<string, { ok: boolean; msg: string }>

interface Keys {
  supabaseUrl:        string
  supabaseAnonKey:    string
  supabaseServiceKey: string
  googleClientId:     string
  googleClientSecret: string
  geminiKey:          string
}

// ── Sub-components ─────────────────────────────────────────────────────────────

function StatusDot({ status }: { status: KeyStatus }) {
  if (status === "idle")    return <span className="w-2 h-2 rounded-full bg-border-2 inline-block" />
  if (status === "testing") return <span className="w-2 h-2 rounded-full bg-amber-400 inline-block animate-pulse" />
  if (status === "ok")      return <span className="w-2 h-2 rounded-full bg-green-500 inline-block" />
  return                           <span className="w-2 h-2 rounded-full bg-red-500 inline-block" />
}

function FieldRow({
  label, value, onChange, placeholder, type = "text", hint, mono = true, status, message
}: {
  label: string; value: string; onChange: (v: string) => void
  placeholder: string; type?: string; hint?: string; mono?: boolean
  status?: KeyStatus; message?: string
}) {
  const [show, setShow] = useState(false)
  const inputType = type === "password" ? (show ? "text" : "password") : type
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-ink-2 uppercase tracking-wider">{label}</label>
        {status && status !== "idle" && (
          <span className={`flex items-center gap-1.5 text-xs font-semibold ${status === "ok" ? "text-green-600" : status === "error" ? "text-red-600" : "text-amber-600"}`}>
            <StatusDot status={status} />
            {message}
          </span>
        )}
      </div>
      <div className="relative">
        <input
          type={inputType}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full bg-surface-2 border border-border rounded-xl px-4 py-3 text-sm outline-none focus:border-ink-2 transition pr-10 ${mono ? "font-mono" : "font-sans"} ${status === "ok" ? "border-green-300 bg-green-50/40" : status === "error" ? "border-red-300 bg-red-50/40" : ""}`}
        />
        {type === "password" && (
          <button onClick={() => setShow(s => !s)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-3 hover:text-ink-2 text-xs">
            {show ? "hide" : "show"}
          </button>
        )}
      </div>
      {hint && <p className="text-xs text-ink-3 leading-relaxed">{hint}</p>}
    </div>
  )
}

function LinkButton({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-xs font-semibold text-ink underline decoration-dotted hover:decoration-solid transition">
      {children} ↗
    </a>
  )
}

function StepBadge({ n, label, active, done }: { n: number; label: string; active: boolean; done: boolean }) {
  return (
    <div className={`flex items-center gap-2 text-xs font-semibold transition-colors ${active ? "text-ink" : done ? "text-green-600" : "text-ink-3"}`}>
      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs transition-colors
        ${done ? "bg-green-500 text-white" : active ? "bg-ink text-white" : "bg-surface-2 text-ink-3"}`}>
        {done ? "✓" : n}
      </div>
      {label}
    </div>
  )
}

// ── Main page ────────────────────────────────────────────────────────────────
export default function SetupPage() {
  const router = useRouter()
  const [step, setStep] = useState<StepId>("welcome")
  const [keys, setKeys] = useState<Keys>({
    supabaseUrl: "", supabaseAnonKey: "", supabaseServiceKey: "",
    googleClientId: "", googleClientSecret: "", geminiKey: "",
  })
  const [validation, setValidation] = useState<ValidationMap>({})
  const [testing, setTesting]       = useState(false)
  const [saving, setSaving]         = useState(false)
  const [allPassed, setAllPassed]   = useState(false)

  const set = (k: keyof Keys) => (v: string) => setKeys(p => ({ ...p, [k]: v }))

  const getStatus = (key: string): KeyStatus => {
    if (testing) return "testing"
    if (!(key in validation)) return "idle"
    return validation[key].ok ? "ok" : "error"
  }

  const testKeys = async () => {
    setTesting(true)
    try {
      const res = await fetch("/api/setup/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supabaseUrl:     keys.supabaseUrl,
          supabaseAnonKey: keys.supabaseAnonKey,
          googleClientId:  keys.googleClientId,
          geminiKey:       keys.geminiKey,
        }),
      })
      const { results } = await res.json()
      setValidation(results)
      const passed = Object.values(results as ValidationMap).every(r => r.ok)
      setAllPassed(passed)
      if (passed) toast.success("All keys valid — ready to save!")
      else toast.error("Some keys failed — fix and retry")
    } catch {
      toast.error("Validation request failed")
    } finally {
      setTesting(false)
    }
  }

  const saveAndFinish = async () => {
    setSaving(true)
    try {
      const res = await fetch("/api/setup/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(keys),
      })
      if (!res.ok) throw new Error("Save failed")
      setStep("done")
    } catch {
      toast.error("Could not save — check server logs")
    } finally {
      setSaving(false)
    }
  }

  const steps: { id: StepId; label: string }[] = [
    { id: "supabase", label: "Supabase" },
    { id: "google",   label: "Google"   },
    { id: "gemini",   label: "Gemini"   },
  ]
  const stepOrder: StepId[] = ["welcome", "supabase", "google", "gemini", "done"]
  const currentIdx = stepOrder.indexOf(step)
  const isDone = (s: StepId) => stepOrder.indexOf(s) < currentIdx

  const canAdvance: Record<StepId, boolean> = {
    welcome:  true,
    supabase: !!keys.supabaseUrl && !!keys.supabaseAnonKey && !!keys.supabaseServiceKey,
    google:   !!keys.googleClientId && !!keys.googleClientSecret,
    gemini:   !!keys.geminiKey,
    done:     true,
  }

  const next = () => {
    const idx = stepOrder.indexOf(step)
    if (idx < stepOrder.length - 1) setStep(stepOrder[idx + 1] as StepId)
  }
  const back = () => {
    const idx = stepOrder.indexOf(step)
    if (idx > 0) setStep(stepOrder[idx - 1] as StepId)
  }

  return (
    <div className="min-h-screen bg-bg flex items-start justify-center px-4 py-12">
      <div className="w-full max-w-2xl">

        {/* Header */}
        <div className="text-center mb-10">
          <div className="font-serif text-5xl text-ink mb-2">Nexus</div>
          <div className="text-ink-3 text-xs tracking-widest uppercase font-semibold">Setup · Personal CRM</div>
        </div>

        {/* Progress bar */}
        {step !== "welcome" && step !== "done" && (
          <div className="flex items-center justify-center gap-6 mb-8">
            {steps.map((s, i) => (
              <div key={s.id} className="flex items-center gap-3">
                <StepBadge n={i+1} label={s.label} active={step === s.id} done={isDone(s.id)} />
                {i < steps.length - 1 && <div className="w-8 h-px bg-border-2" />}
              </div>
            ))}
          </div>
        )}

        {/* Card */}
        <AnimatePresence mode="wait">
          <motion.div key={step}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="bg-surface border border-border rounded-2xl shadow-sm overflow-hidden">

            {/* ── WELCOME ──────────────────────────────────────────── */}
            {step === "welcome" && (
              <div className="p-10 text-center">
                <div className="text-6xl mb-6">◎</div>
                <h1 className="font-serif text-3xl mb-3">Welcome to Nexus</h1>
                <p className="text-ink-2 text-sm leading-relaxed mb-4 max-w-sm mx-auto">
                  Your personal relationship CRM. Never lose touch with the people who matter.
                </p>
                <div className="bg-surface-2 rounded-xl p-5 mb-8 text-left max-w-sm mx-auto space-y-3">
                  <div className="text-xs font-semibold text-ink-3 uppercase tracking-wider mb-2">What you'll need</div>
                  {[
                    ["🗄", "Supabase",   "Free database — supabase.com",     "~3 min"],
                    ["🔑", "Google",     "OAuth for contacts sync",           "~5 min"],
                    ["✦",  "Gemini API", "Free AI key — aistudio.google.com", "~1 min"],
                  ].map(([ic, label, sub, time]) => (
                    <div key={label} className="flex items-center gap-3">
                      <span className="text-lg w-6 text-center">{ic}</span>
                      <div className="flex-1">
                        <div className="text-sm font-semibold">{label}</div>
                        <div className="text-xs text-ink-3">{sub}</div>
                      </div>
                      <div className="text-xs font-mono text-ink-3">{time}</div>
                    </div>
                  ))}
                </div>
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  <button onClick={() => setStep("supabase")}
                    className="bg-ink text-white px-10 py-3.5 rounded-xl text-sm font-semibold hover:bg-ink/80 transition">
                    Get started →
                  </button>
                  <button onClick={() => router.push("/login")}
                    className="border border-border text-ink-2 px-8 py-3.5 rounded-xl text-sm font-semibold hover:bg-surface-2 transition">
                    I already have keys
                  </button>
                </div>
              </div>
            )}

            {/* ── SUPABASE ─────────────────────────────────────────── */}
            {step === "supabase" && (
              <div>
                <div className="px-8 pt-8 pb-5 border-b border-border">
                  <div className="flex items-center gap-3 mb-1">
                    <span className="text-2xl">🗄</span>
                    <h2 className="font-serif text-2xl">Supabase</h2>
                  </div>
                  <p className="text-ink-2 text-sm">Free hosted Postgres — your contacts and memory live here.</p>
                </div>

                {/* Instructions */}
                <div className="mx-8 mt-6 mb-5 bg-surface-2 rounded-xl p-5">
                  <div className="text-xs font-semibold text-ink-3 uppercase tracking-wider mb-3">Setup steps</div>
                  <ol className="space-y-2 text-sm text-ink-2">
                    <li className="flex gap-2.5"><span className="text-ink-3 font-mono text-xs mt-0.5 w-4 flex-shrink-0">1.</span><span>Go to <LinkButton href="https://supabase.com">supabase.com</LinkButton> → New project (free tier)</span></li>
                    <li className="flex gap-2.5"><span className="text-ink-3 font-mono text-xs mt-0.5 w-4 flex-shrink-0">2.</span><span>Settings → API → copy <strong>Project URL</strong>, <strong>anon key</strong>, <strong>service_role key</strong></span></li>
                    <li className="flex gap-2.5"><span className="text-ink-3 font-mono text-xs mt-0.5 w-4 flex-shrink-0">3.</span><span>SQL Editor → paste <strong>supabase/migrations/001_init.sql</strong> → Run</span></li>
                  </ol>
                </div>

                <div className="px-8 pb-8 space-y-5">
                  <FieldRow
                    label="Project URL"
                    value={keys.supabaseUrl}
                    onChange={set("supabaseUrl")}
                    placeholder="https://xxxxxxxxxxxx.supabase.co"
                    status={getStatus("supabase")}
                    message={validation.supabase?.msg}
                    hint="Found in Settings → API → Project URL"
                  />
                  <FieldRow
                    label="Anon Key"
                    value={keys.supabaseAnonKey}
                    onChange={set("supabaseAnonKey")}
                    placeholder="eyJhbGciOiJIUzI1NiIs..."
                    type="password"
                    hint="Settings → API → anon / public key"
                  />
                  <FieldRow
                    label="Service Role Key"
                    value={keys.supabaseServiceKey}
                    onChange={set("supabaseServiceKey")}
                    placeholder="eyJhbGciOiJIUzI1NiIs..."
                    type="password"
                    hint="Settings → API → service_role key (keep secret)"
                  />
                </div>
              </div>
            )}

            {/* ── GOOGLE ───────────────────────────────────────────── */}
            {step === "google" && (
              <div>
                <div className="px-8 pt-8 pb-5 border-b border-border">
                  <div className="flex items-center gap-3 mb-1">
                    <span className="text-2xl">🔑</span>
                    <h2 className="font-serif text-2xl">Google OAuth</h2>
                  </div>
                  <p className="text-ink-2 text-sm">Connects to Google Contacts for 2-way sync.</p>
                </div>

                <div className="mx-8 mt-6 mb-5 bg-surface-2 rounded-xl p-5">
                  <div className="text-xs font-semibold text-ink-3 uppercase tracking-wider mb-3">Setup steps</div>
                  <ol className="space-y-2 text-sm text-ink-2">
                    <li className="flex gap-2.5"><span className="text-ink-3 font-mono text-xs mt-0.5 w-4 flex-shrink-0">1.</span>
                      <span>Go to <LinkButton href="https://console.cloud.google.com">console.cloud.google.com</LinkButton> → New project</span></li>
                    <li className="flex gap-2.5"><span className="text-ink-3 font-mono text-xs mt-0.5 w-4 flex-shrink-0">2.</span>
                      <span>APIs & Services → Enable <strong>People API</strong></span></li>
                    <li className="flex gap-2.5"><span className="text-ink-3 font-mono text-xs mt-0.5 w-4 flex-shrink-0">3.</span>
                      <span>Credentials → Create → <strong>OAuth 2.0 Client ID</strong> → Web application</span></li>
                    <li className="flex gap-2.5"><span className="text-ink-3 font-mono text-xs mt-0.5 w-4 flex-shrink-0">4.</span>
                      <span>Add Authorised Redirect URI:</span></li>
                  </ol>
                  <div className="mt-3 font-mono text-xs bg-ink text-white rounded-lg px-4 py-3 leading-relaxed select-all">
                    {typeof window !== "undefined" ? window.location.origin : "https://your-app.vercel.app"}/api/auth/callback/google
                  </div>
                  <div className="mt-2 text-xs text-ink-3">
                    Also add <code className="bg-surface px-1 rounded">http://localhost:3000/api/auth/callback/google</code> for local dev
                  </div>
                </div>

                <div className="px-8 pb-8 space-y-5">
                  <FieldRow
                    label="Client ID"
                    value={keys.googleClientId}
                    onChange={set("googleClientId")}
                    placeholder="207334216663-xxxx.apps.googleusercontent.com"
                    status={getStatus("google")}
                    message={validation.google?.msg}
                    hint="Credentials → your OAuth client → Client ID"
                  />
                  <FieldRow
                    label="Client Secret"
                    value={keys.googleClientSecret}
                    onChange={set("googleClientSecret")}
                    placeholder="GOCSPX-xxxxxxxxxx"
                    type="password"
                    hint="Credentials → your OAuth client → Client Secret"
                  />
                </div>
              </div>
            )}

            {/* ── GEMINI ───────────────────────────────────────────── */}
            {step === "gemini" && (
              <div>
                <div className="px-8 pt-8 pb-5 border-b border-border">
                  <div className="flex items-center gap-3 mb-1">
                    <span className="text-2xl">✦</span>
                    <h2 className="font-serif text-2xl">Gemini AI</h2>
                  </div>
                  <p className="text-ink-2 text-sm">Powers AI memory summaries, context snapshots, and reminder nudges.</p>
                </div>

                <div className="mx-8 mt-6 mb-5 bg-surface-2 rounded-xl p-5">
                  <div className="text-xs font-semibold text-ink-3 uppercase tracking-wider mb-3">Get your free key</div>
                  <ol className="space-y-2 text-sm text-ink-2">
                    <li className="flex gap-2.5"><span className="text-ink-3 font-mono text-xs mt-0.5 w-4 flex-shrink-0">1.</span>
                      <span>Go to <LinkButton href="https://aistudio.google.com/app/apikey">aistudio.google.com/app/apikey</LinkButton></span></li>
                    <li className="flex gap-2.5"><span className="text-ink-3 font-mono text-xs mt-0.5 w-4 flex-shrink-0">2.</span>
                      <span>Click <strong>Create API key</strong> → select any project</span></li>
                    <li className="flex gap-2.5"><span className="text-ink-3 font-mono text-xs mt-0.5 w-4 flex-shrink-0">3.</span>
                      <span>Copy the key below. Gemini 1.5 Flash is free with generous quota.</span></li>
                  </ol>
                  <div className="mt-4 flex items-center gap-2 text-xs text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                    <span>✓</span> <span>Free tier: 15 requests/min, 1M tokens/day — more than enough for personal use</span>
                  </div>
                </div>

                <div className="px-8 pb-8 space-y-5">
                  <FieldRow
                    label="Gemini API Key"
                    value={keys.geminiKey}
                    onChange={set("geminiKey")}
                    placeholder="AIzaSy..."
                    type="password"
                    status={getStatus("gemini")}
                    message={validation.gemini?.msg}
                    hint="From Google AI Studio — starts with AIzaSy"
                  />

                  {/* Review all keys before saving */}
                  <div className="bg-surface-2 rounded-xl p-5">
                    <div className="text-xs font-semibold text-ink-3 uppercase tracking-wider mb-4">Review all keys</div>
                    <div className="space-y-3">
                      {[
                        { label: "Supabase URL",    val: keys.supabaseUrl,        key: "supabase" },
                        { label: "Supabase Anon",   val: keys.supabaseAnonKey,    key: "supabase" },
                        { label: "Supabase Service",val: keys.supabaseServiceKey, key: "supabase" },
                        { label: "Google Client ID", val: keys.googleClientId,    key: "google"   },
                        { label: "Google Secret",   val: keys.googleClientSecret, key: "google"   },
                        { label: "Gemini Key",       val: keys.geminiKey,          key: "gemini"   },
                      ].map(row => (
                        <div key={row.label} className="flex items-center gap-3">
                          <span className={`w-2 h-2 rounded-full flex-shrink-0 ${row.val ? "bg-green-500" : "bg-border-2"}`} />
                          <span className="text-xs font-semibold text-ink-2 w-36 flex-shrink-0">{row.label}</span>
                          <span className="text-xs font-mono text-ink-3 truncate flex-1">
                            {row.val ? row.val.slice(0, 6) + "••••" + row.val.slice(-4) : "— not set"}
                          </span>
                          {validation[row.key] && (
                            <StatusDot status={validation[row.key].ok ? "ok" : "error"} />
                          )}
                        </div>
                      ))}
                    </div>

                    <button onClick={testKeys} disabled={testing}
                      className="mt-5 w-full border border-border-2 text-ink-2 py-2.5 rounded-xl text-sm font-semibold hover:bg-surface transition disabled:opacity-50 flex items-center justify-center gap-2">
                      {testing ? <><span className="animate-spin inline-block">⟳</span> Testing…</> : "⚡ Test all keys"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ── DONE ─────────────────────────────────────────────── */}
            {step === "done" && (
              <div className="p-10 text-center">
                <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 200 }}>
                  <div className="text-7xl mb-6">✓</div>
                </motion.div>
                <h2 className="font-serif text-3xl mb-3">Nexus is ready</h2>
                <p className="text-ink-2 text-sm leading-relaxed mb-8 max-w-sm mx-auto">
                  Your API keys are saved. Sign in with Google to import your contacts and start your first onboarding.
                </p>
                <div className="bg-surface-2 rounded-xl p-5 text-left mb-8 max-w-sm mx-auto">
                  <div className="text-xs font-semibold text-ink-3 uppercase tracking-wider mb-3">Next steps</div>
                  <div className="space-y-2.5">
                    {[
                      ["1", "Sign in with Google"],
                      ["2", "Import contacts from Google (may take ~30s for large lists)"],
                      ["3", "Bulk assign circles, then card-flip the rest"],
                      ["4", "Your follow-up queue is live. Check it every morning."],
                    ].map(([n, t]) => (
                      <div key={n} className="flex items-start gap-2.5 text-sm text-ink-2">
                        <span className="font-mono text-xs text-ink-3 mt-0.5 w-4 flex-shrink-0">{n}.</span>
                        <span>{t}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <button onClick={() => router.push("/login")}
                  className="bg-ink text-white px-12 py-4 rounded-xl text-sm font-semibold hover:bg-ink/80 transition">
                  Sign in with Google →
                </button>
              </div>
            )}

            {/* ── Footer nav ───────────────────────────────────────── */}
            {step !== "welcome" && step !== "done" && (
              <div className="flex items-center justify-between px-8 py-5 border-t border-border bg-surface-2">
                <button onClick={back} className="text-ink-3 text-sm hover:text-ink-2 transition font-semibold">← Back</button>
                <div className="flex gap-2">
                  {step === "gemini" ? (
                    <>
                      <button onClick={testKeys} disabled={testing || !canAdvance[step]}
                        className="border border-border text-ink-2 px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-surface transition disabled:opacity-40">
                        {testing ? "Testing…" : "Test keys"}
                      </button>
                      <button onClick={saveAndFinish} disabled={saving || !canAdvance[step]}
                        className="bg-ink text-white px-7 py-2.5 rounded-xl text-sm font-semibold hover:bg-ink/80 transition disabled:opacity-40 flex items-center gap-2">
                        {saving ? <><span className="animate-spin inline-block">⟳</span> Saving…</> : "Save & finish →"}
                      </button>
                    </>
                  ) : (
                    <button onClick={next} disabled={!canAdvance[step]}
                      className="bg-ink text-white px-8 py-2.5 rounded-xl text-sm font-semibold hover:bg-ink/80 transition disabled:opacity-40">
                      Continue →
                    </button>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Security note */}
        {step !== "welcome" && step !== "done" && (
          <p className="text-center text-ink-3 text-xs mt-5">
            🔒 Keys are stored encrypted in your own Supabase database, scoped to your user only.
          </p>
        )}
      </div>
    </div>
  )
}
