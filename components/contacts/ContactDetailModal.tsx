"use client"
import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { LAYERS, LAYER_COLORS, LAYER_CADENCE_DAYS, type Contact, type Layer, type MemoryEntry } from "@/types"
import { getDueStatus } from "@/lib/reminders-client"
import { ago, initials } from "@/lib/utils"
import toast from "react-hot-toast"

export default function ContactDetailModal({ contact, prefs, onClose, onRefresh, onMarkDone }: {
  contact: Contact
  prefs: any
  onClose: () => void
  onRefresh: () => void
  onMarkDone: (id: string) => void
}) {
  const [tab, setTab] = useState<"overview"|"memory">("overview")
  const [memories, setMemories] = useState<MemoryEntry[]>([])
  const [noteText, setNoteText] = useState("")
  const [aiLoading, setAiLoading] = useState(false)
  const [contextSnap, setContextSnap] = useState<string|null>(null)

  const due = getDueStatus(contact, prefs.cadence_overrides ?? {})
  const idx = LAYERS.indexOf(contact.layer)
  const color = LAYER_COLORS[contact.layer]
  const dueColor = due.status === "overdue" ? "#B53030" : due.status === "soon" ? "#9C5A10" : "#256040"

  useEffect(() => {
    fetch(`/api/memory?contact_id=${contact.id}`)
      .then(r => r.json())
      .then(setMemories)
  }, [contact.id])

  const addNote = async () => {
    if (!noteText.trim()) return
    await fetch("/api/memory", { method: "POST", headers: {"Content-Type":"application/json"},
      body: JSON.stringify({ contact_id: contact.id, type: "interaction", content: noteText, interaction_date: new Date().toISOString().slice(0,10) }) })
    toast.success("Note saved")
    setNoteText("")
    // Refresh memories
    const m = await fetch(`/api/memory?contact_id=${contact.id}`).then(r => r.json())
    setMemories(m)
  }

  const aiSummarize = async () => {
    if (!noteText.trim()) { toast.error("Write a note first"); return }
    setAiLoading(true)
    const res = await fetch("/api/ai/context", { method: "POST", headers: {"Content-Type":"application/json"},
      body: JSON.stringify({ contact_id: contact.id, action: "summarize", content: noteText }) })
    const d = await res.json()
    setAiLoading(false)
    setNoteText("")
    toast.success("AI summary saved")
    const m = await fetch(`/api/memory?contact_id=${contact.id}`).then(r => r.json())
    setMemories(m)
  }

  const getContextSnap = async () => {
    setAiLoading(true)
    const res = await fetch("/api/ai/context", { method: "POST", headers: {"Content-Type":"application/json"},
      body: JSON.stringify({ contact_id: contact.id, action: "context_snapshot" }) })
    const d = await res.json()
    setContextSnap(d.snapshot)
    setAiLoading(false)
  }

  const deleteMemory = async (id: string) => {
    await fetch("/api/memory", { method: "DELETE", headers: {"Content-Type":"application/json"}, body: JSON.stringify({ id }) })
    setMemories(m => m.filter(x => x.id !== id))
  }

  return (
    <div className="fixed inset-0 bg-ink/40 backdrop-blur-sm z-50 flex items-center justify-end" onClick={onClose}>
      <motion.div initial={{ x: 400, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 400, opacity: 0 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
        className="w-[520px] h-full bg-surface border-l border-border flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-start gap-4 p-6 border-b border-border flex-shrink-0">
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-xl font-bold flex-shrink-0"
            style={{background: color+"18", color}}>
            {initials(contact.first_name, contact.last_name)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-serif text-2xl leading-tight">{contact.first_name} {contact.last_name}</div>
            <div className="text-ink-2 text-sm mt-0.5">{[contact.role, contact.company].filter(Boolean).join(" · ") || "—"}</div>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full" style={{background: color+"14", color}}>{contact.layer}</span>
              <span className="text-xs font-mono font-semibold px-2 py-1 rounded-md" style={{background: dueColor+"12", color: dueColor}}>{due.label}</span>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg border border-border flex items-center justify-center text-ink-2 hover:bg-surface-2 text-lg transition">×</button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-border flex-shrink-0">
          {(["overview","memory"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`flex-1 py-2.5 text-sm font-semibold capitalize transition-colors border-b-2 ${tab === t ? "border-ink text-ink" : "border-transparent text-ink-3 hover:text-ink-2"}`}>
              {t}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {tab === "overview" && (
            <div className="space-y-5">
              {/* Stats row */}
              <div className="grid grid-cols-3 gap-3">
                {[
                  { l: "Status",       v: due.label,                        c: dueColor },
                  { l: "Last contact", v: ago(contact.last_contacted_at),   c: undefined },
                  { l: "Cadence",      v: `/${LAYER_CADENCE_DAYS[contact.layer]}d`, c: undefined },
                ].map(s => (
                  <div key={s.l} className="bg-surface-2 rounded-xl p-3.5">
                    <div className="text-xs text-ink-3 font-semibold uppercase tracking-wider mb-1">{s.l}</div>
                    <div className="text-sm font-semibold" style={s.c ? {color: s.c} : {}}>{s.v}</div>
                  </div>
                ))}
              </div>

              {/* Contact info */}
              <div className="bg-surface-2 rounded-xl p-4 space-y-2">
                {contact.email && <div className="flex items-center gap-2 text-sm"><span className="text-ink-3 w-16 text-xs">Email</span><a href={`mailto:${contact.email}`} className="text-blue-600 hover:underline">{contact.email}</a></div>}
                {contact.phone && <div className="flex items-center gap-2 text-sm"><span className="text-ink-3 w-16 text-xs">Phone</span><span>{contact.phone}</span></div>}
              </div>

              {/* Actions */}
              <div className="flex gap-2">
                <button onClick={() => onMarkDone(contact.id)}
                  className="flex-1 bg-ink text-white py-2.5 rounded-xl text-sm font-semibold hover:bg-ink/80 transition">
                  ✓ Mark contacted
                </button>
                <button onClick={getContextSnap} disabled={aiLoading}
                  className="flex-1 border border-border text-ink-2 py-2.5 rounded-xl text-sm font-semibold hover:bg-surface-2 transition disabled:opacity-50">
                  {aiLoading ? "…" : "✦ AI brief"}
                </button>
              </div>

              {/* AI context snapshot */}
              {contextSnap && (
                <div className="bg-surface-2 border border-border rounded-xl p-4">
                  <div className="text-xs font-semibold text-ink-3 uppercase tracking-wider mb-2">Pre-outreach brief</div>
                  <div className="text-sm text-ink-2 leading-relaxed whitespace-pre-wrap">{contextSnap}</div>
                </div>
              )}

              {/* Tags */}
              {contact.tags?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {contact.tags.map(t => (
                    <span key={t} className="text-xs px-2.5 py-1 bg-surface-2 border border-border rounded-full text-ink-2">{t}</span>
                  ))}
                </div>
              )}

              {/* Move layer */}
              <div>
                <div className="text-xs text-ink-3 font-semibold uppercase tracking-wider mb-2">Move to layer</div>
                <div className="flex gap-2 flex-wrap">
                  {LAYERS.filter(l => l !== contact.layer).map(l => (
                    <button key={l} className="text-xs px-3 py-1.5 border border-border rounded-lg text-ink-2 hover:bg-surface-2 transition"
                      style={{borderColor: LAYER_COLORS[l]+"40"}}
                      onClick={async () => {
                        await fetch("/api/contacts", { method: "PATCH", headers: {"Content-Type":"application/json"}, body: JSON.stringify({ id: contact.id, layer: l, next_due_at: new Date(Date.now() + LAYER_CADENCE_DAYS[l]*86400000).toISOString() }) })
                        toast.success(`Moved to ${l}`)
                        onRefresh(); onClose()
                      }}>
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === "memory" && (
            <div className="space-y-4">
              {/* Add note */}
              <div className="bg-surface-2 rounded-xl p-4">
                <div className="text-xs text-ink-3 font-semibold uppercase tracking-wider mb-2">Log interaction</div>
                <textarea value={noteText} onChange={e => setNoteText(e.target.value)}
                  placeholder="What did you discuss? Any commitments, context, next steps…"
                  className="w-full bg-surface border border-border rounded-lg p-3 text-sm font-sans text-ink outline-none focus:border-ink-2 transition resize-none min-h-24" />
                <div className="flex gap-2 mt-2">
                  <button onClick={addNote} className="bg-ink text-white px-4 py-2 rounded-lg text-xs font-semibold hover:bg-ink/80 transition">Save note</button>
                  <button onClick={aiSummarize} disabled={aiLoading}
                    className="border border-border text-ink-2 px-4 py-2 rounded-lg text-xs font-semibold hover:bg-surface transition disabled:opacity-50">
                    {aiLoading ? "…" : "✦ AI summarise"}
                  </button>
                </div>
              </div>

              {/* Memory timeline */}
              <div className="space-y-2">
                {memories.length === 0 && (
                  <div className="text-center py-8 text-ink-3 text-sm">No memory entries yet.</div>
                )}
                {memories.map(m => (
                  <div key={m.id} className="bg-surface border border-border rounded-xl p-4 group">
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                        m.type === "ai_summary"        ? "bg-purple-50 text-purple-700" :
                        m.type === "context_snapshot"  ? "bg-blue-50   text-blue-700"  :
                        m.type === "interaction"       ? "bg-green-50  text-green-700" :
                        "bg-surface-2 text-ink-3"}`}>
                        {m.ai_generated ? "✦ " : ""}{m.type.replace("_"," ")}
                      </span>
                      <span className="text-xs text-ink-3 font-mono ml-auto">{m.created_at.slice(0,10)}</span>
                      <button onClick={() => deleteMemory(m.id)}
                        className="opacity-0 group-hover:opacity-100 text-ink-3 hover:text-red-500 text-xs transition">×</button>
                    </div>
                    <div className="text-sm text-ink-2 leading-relaxed whitespace-pre-wrap">{m.content}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  )
}
