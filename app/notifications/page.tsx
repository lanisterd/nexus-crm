"use client"
import { useState, useEffect } from "react"
import Sidebar from "@/components/layout/Sidebar"
import TopBar from "@/components/layout/TopBar"
import { buildDigestText } from "@/lib/reminders-client"
import toast from "react-hot-toast"

export default function NotificationsPage() {
  const [prefs, setPrefs] = useState<any>(null)
  const [email, setEmail] = useState("")
  const [contacts, setContacts] = useState<any[]>([])

  useEffect(() => {
    Promise.all([fetch("/api/prefs").then(r=>r.json()), fetch("/api/contacts?due_soon=true&limit=200").then(r=>r.json())])
      .then(([p, c]) => { setPrefs(p); setEmail(p.digest_email ?? ""); setContacts(c.contacts ?? []) })
  }, [])

  const overrides = prefs?.cadence_overrides ?? {}
  const overdue = contacts.filter((c:any) => { const d = Math.floor((new Date(c.next_due_at).getTime() - Date.now())/86400000); return d < 0 })
  const soon    = contacts.filter((c:any) => { const d = Math.floor((new Date(c.next_due_at).getTime() - Date.now())/86400000); return d >= 0 && d <= 7 })

  const copyDigest = () => {
    const text = buildDigestText(overdue, soon, overrides)
    navigator.clipboard.writeText(text).then(() => { toast.success("📋 Digest copied"); if (/Mac|iPhone|iPad/.test(navigator.userAgent)) setTimeout(() => { window.location.href = "x-apple-reminderkit://" }, 400) })
  }

  const sendEmail = () => {
    if (!email) { toast.error("Save email first"); return }
    const text = buildDigestText(overdue, soon, overrides)
    const d = new Date().toLocaleDateString("en", { weekday:"short", month:"short", day:"numeric" })
    window.location.href = `mailto:${email}?subject=${encodeURIComponent("Nexus follow-ups — "+d)}&body=${encodeURIComponent(text)}`
  }

  return (
    <div className="flex h-screen bg-bg overflow-hidden">
      <Sidebar active="notifications" overdueCount={overdue.length} total={contacts.length} />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar title="Notifications" />
        <div className="flex-1 overflow-y-auto p-7 max-w-3xl">
          <div className="grid grid-cols-2 gap-4">

            {/* Apple Reminders */}
            <div className="bg-surface border border-border rounded-xl overflow-hidden shadow-sm">
              <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
                <span className="text-xl">🍎</span>
                <span className="font-semibold text-sm flex-1">Apple Reminders</span>
                <span className="text-xs px-2 py-1 rounded-full font-semibold bg-amber-50 text-amber-700">Setup needed</span>
              </div>
              <div className="p-5 space-y-4">
                <p className="text-sm text-ink-2 leading-relaxed">
                  Auto-creates a <strong>Nexus Follow-ups</strong> list every morning at 8am via Apple Shortcuts.
                </p>
                <div className="bg-ink rounded-xl p-4 space-y-2">
                  <div className="text-xs text-white/40 font-semibold uppercase tracking-wider mb-3">Shortcut: Nexus Morning Briefing</div>
                  {[["🌐","Open Nexus URL in Safari"],["📋","Get clipboard (digest auto-copies)"],["🔔","Add reminder → Nexus Follow-ups"],["🗑","Clear yesterday's reminders"]].map(([ic,txt]) => (
                    <div key={txt as string} className="flex items-center gap-3 text-xs text-white/80 py-1 border-b border-white/10 last:border-0">
                      <span>{ic}</span><span>{txt}</span>
                    </div>
                  ))}
                </div>
                <ol className="space-y-2 text-xs text-ink-2 list-decimal list-inside">
                  <li>Download .shortcut file → tap to install</li>
                  <li>Shortcuts → Automation → + → <strong>Time of Day 8:00 AM</strong></li>
                  <li>Add action: Run Shortcut → <strong>Nexus Morning Briefing</strong></li>
                  <li>Turn <strong>OFF</strong> "Ask Before Running" for silent sync</li>
                </ol>
                <div className="flex gap-2 flex-wrap">
                  <button onClick={copyDigest} className="text-xs px-4 py-2 bg-ink text-white rounded-lg font-semibold hover:bg-ink/80 transition">🍎 Copy digest now</button>
                  <button className="text-xs px-4 py-2 border border-border text-ink-2 rounded-lg hover:bg-surface-2 transition">↓ .shortcut</button>
                </div>
              </div>
            </div>

            {/* Email */}
            <div className="bg-surface border border-border rounded-xl overflow-hidden shadow-sm">
              <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
                <span className="text-xl">✉</span>
                <span className="font-semibold text-sm flex-1">Email Digest</span>
                <span className={`text-xs px-2 py-1 rounded-full font-semibold ${prefs?.digest_email ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700"}`}>
                  {prefs?.digest_email ? "Active" : "Setup needed"}
                </span>
              </div>
              <div className="p-5 space-y-4">
                <p className="text-sm text-ink-2 leading-relaxed">Daily digest with all overdue + due-soon contacts, sent at 8am via Vercel Cron.</p>
                <ol className="space-y-2 text-xs text-ink-2 list-decimal list-inside">
                  <li>Enter your email and tap <strong>Save</strong></li>
                  <li>Vercel Cron runs at 8am daily and logs the digest</li>
                  <li>Or click <strong>Send now</strong> to open in your mail app</li>
                </ol>
                <div className="flex gap-2">
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"
                    className="flex-1 bg-surface-2 border border-border rounded-xl px-4 py-2.5 text-sm font-sans text-ink outline-none focus:border-ink-2 transition" />
                  <button onClick={async () => {
                    await fetch("/api/prefs", { method:"PATCH", headers:{"Content-Type":"application/json"}, body: JSON.stringify({ digest_email: email }) })
                    toast.success("Email saved"); setPrefs((p:any) => ({...p, digest_email: email}))
                  }} className="px-4 py-2.5 bg-ink text-white rounded-xl text-sm font-semibold hover:bg-ink/80 transition">Save</button>
                </div>
                <div className="flex gap-2">
                  <button onClick={sendEmail} className="text-xs px-4 py-2 bg-green-700 text-white rounded-lg font-semibold hover:bg-green-800 transition">✉ Send now</button>
                  <button onClick={() => { const text = buildDigestText(overdue, soon, overrides); alert(text) }}
                    className="text-xs px-4 py-2 border border-border text-ink-2 rounded-lg hover:bg-surface-2 transition">Preview</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
