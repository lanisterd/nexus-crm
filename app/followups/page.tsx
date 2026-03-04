"use client"
import { useState, useEffect, useCallback } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { LAYERS, LAYER_COLORS, LAYER_CADENCE_DAYS, type Layer, type Contact, type ContactWithDue } from "@/types"
import { getDueStatus, buildDigestText, sortByUrgency } from "@/lib/reminders-client"
import { ago, initials } from "@/lib/utils"
import toast from "react-hot-toast"
import Sidebar from "@/components/layout/Sidebar"
import TopBar from "@/components/layout/TopBar"
import ContactDetailModal from "@/components/contacts/ContactDetailModal"
import SnoozeMenu from "@/components/contacts/SnoozeMenu"

export default function FollowupsPage() {
  const [contacts, setContacts] = useState<Contact[]>([])
  const [loading, setLoading]   = useState(true)
  const [prefs, setPrefs]       = useState<any>({})
  const [detail, setDetail]     = useState<Contact | null>(null)
  const [snoozeTarget, setSnoozeTarget] = useState<{id:string, x:number, y:number} | null>(null)

  const fetchData = useCallback(async () => {
    const [cr, pr] = await Promise.all([
      fetch("/api/contacts?due_soon=true&limit=200").then(r => r.json()),
      fetch("/api/prefs").then(r => r.json()),
    ])
    setContacts(cr.contacts ?? [])
    setPrefs(pr)
    setLoading(false)
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  const overrides = prefs.cadence_overrides ?? {}
  const overdue = sortByUrgency(contacts.filter(c => getDueStatus(c, overrides).status === "overdue"), overrides)
  const soon    = sortByUrgency(contacts.filter(c => getDueStatus(c, overrides).status === "soon"),    overrides)
  const total   = overdue.length + soon.length

  const markDone = async (id: string) => {
    await fetch("/api/contacts/mark-done", { method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify({ contact_id: id }) })
    const c = contacts.find(x => x.id === id)
    toast.success(`✓ ${c?.first_name} — next in ${LAYER_CADENCE_DAYS[c?.layer as Layer]}d`)
    fetchData()
  }

  const snooze = async (days: number) => {
    if (!snoozeTarget) return
    await fetch("/api/contacts/snooze", { method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify({ contact_id: snoozeTarget.id, days }) })
    const c = contacts.find(x => x.id === snoozeTarget.id)
    toast(`⏸ ${c?.first_name} snoozed ${days}d`)
    setSnoozeTarget(null)
    fetchData()
  }

  const copyDigest = () => {
    const text = buildDigestText(overdue, soon, overrides)
    navigator.clipboard.writeText(text).then(() => toast.success("Digest copied"))
  }

  const sendEmail = async () => {
    if (!prefs.digest_email) { toast.error("Set digest email in Settings first"); return }
    const text = buildDigestText(overdue, soon, overrides)
    const d = new Date().toLocaleDateString("en", { weekday: "short", month: "short", day: "numeric" })
    window.location.href = `mailto:${prefs.digest_email}?subject=${encodeURIComponent("Nexus follow-ups — " + d)}&body=${encodeURIComponent(text)}`
  }

  if (loading) return (
    <div className="flex h-screen bg-bg">
      <Sidebar active="followups" overdueCount={0} total={0} />
      <div className="flex-1 flex items-center justify-center">
        <div className="text-ink-3 text-sm font-mono animate-pulse">Loading…</div>
      </div>
    </div>
  )

  return (
    <div className="flex h-screen bg-bg overflow-hidden">
      <Sidebar active="followups" overdueCount={overdue.length} total={contacts.length} />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar title="Follow-ups" actions={
          <div className="flex gap-2">
            <button onClick={copyDigest} className="btn-outline text-xs px-3 py-1.5">🍎 Copy digest</button>
            <button onClick={sendEmail}  className="btn-outline text-xs px-3 py-1.5">✉ Email</button>
          </div>
        } />
        <div className="flex-1 overflow-y-auto p-7">

          {/* Summary */}
          <div className="flex items-baseline gap-3 mb-6">
            <div className="font-serif text-2xl text-ink">
              {total === 0 ? "All caught up ✓" : `${total} contact${total > 1 ? "s" : ""} need attention`}
            </div>
            {total > 0 && <div className="text-ink-3 text-sm">{new Date().toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" })}</div>}
          </div>

          {/* 3 columns */}
          <div className="grid grid-cols-3 gap-4 mb-8">
            {[
              { label: "Overdue",  color: "#B53030", items: overdue },
              { label: "Due soon", color: "#9C5A10", items: soon   },
              { label: "On track", color: "#256040", items: []     },
            ].map(col => (
              <div key={col.label} className="bg-surface border border-border rounded-xl overflow-hidden shadow-sm">
                <div className="flex items-center gap-2.5 px-4 py-3 border-b border-border">
                  <div className="w-2 h-2 rounded-full" style={{background: col.color}} />
                  <span className="text-xs font-semibold" style={{color: col.color}}>{col.label}</span>
                  <span className="ml-auto font-mono text-xs text-ink-3">{col.items.length}</span>
                </div>
                {col.items.length === 0
                  ? <div className="py-8 text-center text-ink-3 text-xs">None here</div>
                  : col.items.map(c => {
                      const due = getDueStatus(c, overrides)
                      const idx = LAYERS.indexOf(c.layer)
                      return (
                        <div key={c.id} onClick={() => setDetail(c)}
                          className="flex items-center gap-3 px-4 py-3 border-b border-border last:border-0 hover:bg-surface-2 cursor-pointer transition-colors group">
                          <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                            style={{background: LAYER_COLORS[c.layer]+"18", color: LAYER_COLORS[c.layer]}}>
                            {initials(c.first_name, c.last_name)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-semibold truncate">{c.first_name} {c.last_name}</div>
                            <div className="text-xs text-ink-3">{c.layer}</div>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <div className="text-xs font-mono font-semibold" style={{color: col.color}}>{due.label}</div>
                            <div className="text-xs text-ink-3">/{LAYER_CADENCE_DAYS[c.layer]}d</div>
                          </div>
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
                            <button onClick={() => markDone(c.id)}
                              className="w-6 h-6 rounded bg-surface border border-border text-xs hover:bg-green-50 hover:border-green-300 hover:text-green-700 transition flex items-center justify-center">✓</button>
                            <button onClick={e => setSnoozeTarget({id: c.id, x: e.clientX, y: e.clientY})}
                              className="w-6 h-6 rounded bg-surface border border-border text-xs hover:bg-amber-50 hover:border-amber-300 transition flex items-center justify-center">⏸</button>
                          </div>
                        </div>
                      )
                    })
                }
              </div>
            ))}
          </div>

          {/* Cadence summary */}
          <div className="font-serif text-base text-ink mb-4">Cadence by layer</div>
          <div className="bg-surface border border-border rounded-xl overflow-hidden shadow-sm">
            <div className="grid grid-cols-4 px-5 py-2.5 text-xs font-semibold text-ink-3 uppercase tracking-wider bg-surface-2 border-b border-border">
              <div>Layer</div><div>Cadence</div><div>Contacts</div><div>Overdue</div>
            </div>
            {LAYERS.map((l, i) => {
              const lContacts = contacts.filter(c => c.layer === l)
              const lOverdue  = lContacts.filter(c => getDueStatus(c, overrides).status === "overdue").length
              return (
                <div key={l} className="grid grid-cols-4 px-5 py-3 border-b border-border last:border-0 text-sm items-center">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full" style={{background: LAYER_COLORS[l]}} />
                    {l}
                  </div>
                  <div className="font-mono text-xs text-ink-2">every {overrides[l] ?? LAYER_CADENCE_DAYS[l]}d</div>
                  <div className="font-mono text-xs text-ink-3">{lContacts.length}</div>
                  <div className={`font-mono text-xs font-semibold ${lOverdue ? "text-red-600" : "text-ink-3"}`}>{lOverdue || "—"}</div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {detail && <ContactDetailModal contact={detail} prefs={prefs} onClose={() => setDetail(null)} onRefresh={fetchData} onMarkDone={markDone} />}
      {snoozeTarget && <SnoozeMenu x={snoozeTarget.x} y={snoozeTarget.y} onSnooze={snooze} onClose={() => setSnoozeTarget(null)} />}
    </div>
  )
}
