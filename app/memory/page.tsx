"use client"
import { useState, useEffect } from "react"
import Sidebar from "@/components/layout/Sidebar"
import TopBar from "@/components/layout/TopBar"
import { LAYER_COLORS, type Contact, type MemoryEntry } from "@/types"
import { initials } from "@/lib/utils"
import toast from "react-hot-toast"

export default function MemoryPage() {
  const [contacts, setContacts] = useState<Contact[]>([])
  const [selected, setSelected] = useState<Contact|null>(null)
  const [memories, setMemories] = useState<MemoryEntry[]>([])
  const [note, setNote]         = useState("")
  const [aiLoading, setAiLoading] = useState(false)
  const [search, setSearch]     = useState("")

  useEffect(() => {
    fetch("/api/contacts?limit=2500").then(r => r.json()).then(d => setContacts(d.contacts ?? []))
  }, [])

  const loadMemories = async (c: Contact) => {
    setSelected(c); setMemories([])
    const m = await fetch(`/api/memory?contact_id=${c.id}`).then(r => r.json())
    setMemories(m)
  }

  const addNote = async () => {
    if (!note.trim() || !selected) return
    await fetch("/api/memory", { method:"POST", headers:{"Content-Type":"application/json"},
      body: JSON.stringify({ contact_id: selected.id, type:"interaction", content:note, interaction_date: new Date().toISOString().slice(0,10) }) })
    toast.success("Note saved"); setNote("")
    const m = await fetch(`/api/memory?contact_id=${selected.id}`).then(r=>r.json()); setMemories(m)
  }

  const aiSummarize = async () => {
    if (!note.trim()) { toast.error("Write a note first"); return }
    setAiLoading(true)
    await fetch("/api/ai/context", { method:"POST", headers:{"Content-Type":"application/json"},
      body: JSON.stringify({ contact_id: selected!.id, action:"summarize", content:note }) })
    setAiLoading(false); setNote(""); toast.success("AI summary saved")
    const m = await fetch(`/api/memory?contact_id=${selected!.id}`).then(r=>r.json()); setMemories(m)
  }

  const aiSnapshot = async () => {
    setAiLoading(true)
    const res = await fetch("/api/ai/context", { method:"POST", headers:{"Content-Type":"application/json"},
      body: JSON.stringify({ contact_id: selected!.id, action:"context_snapshot" }) })
    const d = await res.json(); setAiLoading(false); toast.success("Context snapshot saved")
    const m = await fetch(`/api/memory?contact_id=${selected!.id}`).then(r=>r.json()); setMemories(m)
  }

  const filtered = contacts.filter(c => `${c.first_name} ${c.last_name} ${c.company}`.toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="flex h-screen bg-bg overflow-hidden">
      <Sidebar active="memory" overdueCount={0} total={contacts.length} />
      <div className="flex-1 flex min-w-0 overflow-hidden">

        {/* Contact list */}
        <div className="w-64 border-r border-border flex flex-col bg-surface">
          <div className="p-4 border-b border-border">
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search contacts…"
              className="w-full bg-surface-2 border border-border rounded-lg px-3 py-2 text-sm outline-none focus:border-ink-2" />
          </div>
          <div className="flex-1 overflow-y-auto">
            {filtered.slice(0, 100).map(c => (
              <div key={c.id} onClick={() => loadMemories(c)}
                className={`flex items-center gap-3 px-4 py-3 cursor-pointer border-b border-border transition-colors ${selected?.id === c.id ? "bg-surface-2" : "hover:bg-surface-2"}`}>
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                  style={{background: LAYER_COLORS[c.layer]+"18", color: LAYER_COLORS[c.layer]}}>
                  {initials(c.first_name, c.last_name)}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{c.first_name} {c.last_name}</div>
                  <div className="text-xs text-ink-3 truncate">{c.layer}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Memory panel */}
        <div className="flex-1 flex flex-col min-w-0">
          <TopBar title={selected ? `${selected.first_name} ${selected.last_name}` : "Memory"} />
          <div className="flex-1 overflow-y-auto p-6">
            {!selected && (
              <div className="text-center py-24 text-ink-3">
                <div className="text-4xl mb-3 opacity-30">◷</div>
                <div className="text-sm">Select a contact to view their memory</div>
              </div>
            )}
            {selected && (
              <div className="max-w-2xl space-y-5">
                {/* Add note */}
                <div className="bg-surface border border-border rounded-xl p-5">
                  <div className="text-xs text-ink-3 font-semibold uppercase tracking-wider mb-3">Log interaction</div>
                  <textarea value={note} onChange={e => setNote(e.target.value)}
                    placeholder="What did you discuss? Commitments, context, what they mentioned…"
                    className="w-full bg-surface-2 border border-border rounded-xl p-4 text-sm font-sans text-ink outline-none focus:border-ink-2 transition resize-none min-h-28" />
                  <div className="flex gap-2 mt-3">
                    <button onClick={addNote} className="bg-ink text-white px-5 py-2 rounded-lg text-xs font-semibold hover:bg-ink/80 transition">Save note</button>
                    <button onClick={aiSummarize} disabled={aiLoading}
                      className="border border-border text-ink-2 px-5 py-2 rounded-lg text-xs font-semibold hover:bg-surface-2 transition disabled:opacity-50">
                      {aiLoading ? "…" : "✦ AI summarise"}
                    </button>
                    <button onClick={aiSnapshot} disabled={aiLoading}
                      className="border border-border text-ink-2 px-5 py-2 rounded-lg text-xs font-semibold hover:bg-surface-2 transition disabled:opacity-50 ml-auto">
                      ✦ Context snapshot
                    </button>
                  </div>
                </div>

                {/* Timeline */}
                <div className="text-xs text-ink-3 font-semibold uppercase tracking-wider">Memory timeline · {memories.length} entries</div>
                {memories.length === 0 && <div className="text-sm text-ink-3 text-center py-8">No entries yet. Log your first interaction above.</div>}
                {memories.map(m => (
                  <div key={m.id} className="bg-surface border border-border rounded-xl p-5">
                    <div className="flex items-center gap-2 mb-3">
                      <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                        m.type === "ai_summary"       ? "bg-purple-50 text-purple-700" :
                        m.type === "context_snapshot" ? "bg-blue-50   text-blue-700"  :
                        m.type === "interaction"      ? "bg-green-50  text-green-700" : "bg-surface-2 text-ink-3"}`}>
                        {m.ai_generated ? "✦ " : ""}{m.type.replace(/_/g," ")}
                      </span>
                      <span className="font-mono text-xs text-ink-3 ml-auto">{m.interaction_date || m.created_at.slice(0,10)}</span>
                    </div>
                    <div className="text-sm text-ink-2 leading-relaxed whitespace-pre-wrap">{m.content}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
