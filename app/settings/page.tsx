"use client"
import { useState, useEffect } from "react"
import { LAYERS, LAYER_COLORS, LAYER_CADENCE_DAYS, type Layer } from "@/types"
import Sidebar from "@/components/layout/Sidebar"
import TopBar from "@/components/layout/TopBar"
import toast from "react-hot-toast"

export default function SettingsPage() {
  const [prefs, setPrefs] = useState<any>(null)
  const [cadence, setCadence] = useState<Record<Layer, number>>({...LAYER_CADENCE_DAYS})
  const [email, setEmail]   = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetch("/api/prefs").then(r => r.json()).then(p => {
      setPrefs(p)
      setEmail(p.digest_email ?? "")
      const overrides = p.cadence_overrides ?? {}
      setCadence(l => ({ ...l, ...overrides }))
    })
  }, [])

  const save = async () => {
    setSaving(true)
    await fetch("/api/prefs", { method: "PATCH", headers: {"Content-Type":"application/json"},
      body: JSON.stringify({ cadence_overrides: cadence, digest_email: email || null }) })
    setSaving(false)
    toast.success("Settings saved")
  }

  const toggle = async (key: string, val: boolean) => {
    await fetch("/api/prefs", { method: "PATCH", headers: {"Content-Type":"application/json"}, body: JSON.stringify({ [key]: val }) })
    setPrefs((p: any) => ({ ...p, [key]: val }))
  }

  return (
    <div className="flex h-screen bg-bg overflow-hidden">
      <Sidebar active="settings" overdueCount={0} total={0} />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar title="Settings" />
        <div className="flex-1 overflow-y-auto p-7 max-w-2xl">

          {/* Cadence */}
          <div className="bg-surface border border-border rounded-xl overflow-hidden shadow-sm mb-5">
            <div className="px-5 py-3 bg-surface-2 border-b border-border text-xs font-semibold text-ink-2 uppercase tracking-wider">Follow-up cadence</div>
            {LAYERS.map(l => (
              <div key={l} className="flex items-center gap-4 px-5 py-4 border-b border-border last:border-0">
                <div className="flex items-center gap-2.5 flex-1">
                  <div className="w-2.5 h-2.5 rounded-full" style={{background: LAYER_COLORS[l]}} />
                  <div>
                    <div className="text-sm font-semibold">{l}</div>
                    <div className="text-xs text-ink-3">Default: every {LAYER_CADENCE_DAYS[l]} days</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input type="number" min={1} max={365} value={cadence[l]}
                    onChange={e => setCadence(c => ({...c, [l]: parseInt(e.target.value)||LAYER_CADENCE_DAYS[l]}))}
                    className="w-16 text-center bg-surface-2 border border-border rounded-lg py-1.5 text-sm font-mono outline-none focus:border-ink-2" />
                  <span className="text-xs text-ink-3">days</span>
                </div>
              </div>
            ))}
          </div>

          {/* Email digest */}
          <div className="bg-surface border border-border rounded-xl overflow-hidden shadow-sm mb-5">
            <div className="px-5 py-3 bg-surface-2 border-b border-border text-xs font-semibold text-ink-2 uppercase tracking-wider">Email digest</div>
            <div className="px-5 py-4">
              <div className="text-sm text-ink-2 mb-3">Daily digest email — sent at 8am via Vercel Cron</div>
              <div className="flex gap-3">
                <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="flex-1 bg-surface-2 border border-border rounded-xl px-4 py-2.5 text-sm font-sans text-ink outline-none focus:border-ink-2 transition" />
              </div>
            </div>
          </div>

          {/* Toggles */}
          <div className="bg-surface border border-border rounded-xl overflow-hidden shadow-sm mb-6">
            <div className="px-5 py-3 bg-surface-2 border-b border-border text-xs font-semibold text-ink-2 uppercase tracking-wider">Behaviour</div>
            {[
              { key: "copy_on_open", label: "Copy digest on open", sub: "Auto-copies follow-up text to clipboard for 8am Shortcuts automation" },
              { key: "browser_notifs", label: "Browser notifications", sub: "OS alert when overdue contacts exist" },
            ].map(s => (
              <div key={s.key} className="flex items-center gap-4 px-5 py-4 border-b border-border last:border-0">
                <div className="flex-1">
                  <div className="text-sm font-semibold">{s.label}</div>
                  <div className="text-xs text-ink-3 mt-0.5">{s.sub}</div>
                </div>
                <button onClick={() => toggle(s.key, !prefs?.[s.key])}
                  className={`w-10 h-6 rounded-full transition-colors relative ${prefs?.[s.key] ? "bg-ink" : "bg-border-2"}`}>
                  <span className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all ${prefs?.[s.key] ? "left-5" : "left-1"}`} />
                </button>
              </div>
            ))}
          </div>

          <button onClick={save} disabled={saving}
            className="bg-ink text-white px-8 py-3 rounded-xl text-sm font-semibold hover:bg-ink/80 transition disabled:opacity-50">
            {saving ? "Saving…" : "Save settings"}
          </button>
        </div>
      </div>
    </div>
  )
}
// Note: share section is rendered inline in the settings page below — exported component only
