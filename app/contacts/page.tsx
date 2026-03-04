"use client"
import { useState, useEffect, useCallback } from "react"
import { LAYERS, LAYER_COLORS, LAYER_CADENCE_DAYS, type Contact, type Layer } from "@/types"
import { getDueStatus } from "@/lib/reminders-client"
import { ago, initials } from "@/lib/utils"
import Sidebar from "@/components/layout/Sidebar"
import TopBar from "@/components/layout/TopBar"
import ContactDetailModal from "@/components/contacts/ContactDetailModal"
import toast from "react-hot-toast"

export default function ContactsPage() {
  const [contacts, setContacts]   = useState<Contact[]>([])
  const [total, setTotal]         = useState(0)
  const [page, setPage]           = useState(1)
  const [search, setSearch]       = useState("")
  const [layer, setLayer]         = useState<Layer|"">("")
  const [loading, setLoading]     = useState(true)
  const [prefs, setPrefs]         = useState<any>({})
  const [detail, setDetail]       = useState<Contact|null>(null)
  const LIMIT = 50

  const fetchData = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ page: String(page), limit: String(LIMIT) })
    if (search) params.set("search", search)
    if (layer)  params.set("layer", layer)
    const [cr, pr] = await Promise.all([
      fetch(`/api/contacts?${params}`).then(r => r.json()),
      fetch("/api/prefs").then(r => r.json()),
    ])
    setContacts(cr.contacts ?? [])
    setTotal(cr.total ?? 0)
    setPrefs(pr)
    setLoading(false)
  }, [page, search, layer])

  useEffect(() => { fetchData() }, [fetchData])

  const overrides = prefs.cadence_overrides ?? {}

  return (
    <div className="flex h-screen bg-bg overflow-hidden">
      <Sidebar active="contacts" overdueCount={0} total={total} />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar title="Contacts" onSearch={q => { setSearch(q); setPage(1) }}
          actions={
            <div className="flex gap-2">
              {(["", ...LAYERS] as (Layer|"")[]).map(l => (
                <button key={l} onClick={() => { setLayer(l); setPage(1) }}
                  className={`text-xs px-3 py-1.5 rounded-full border transition ${layer === l
                    ? "bg-ink text-white border-ink"
                    : "bg-surface border-border text-ink-2 hover:bg-surface-2"}`}>
                  {l || "All"}
                </button>
              ))}
            </div>
          }
        />
        <div className="flex-1 overflow-y-auto">
          {/* Table header */}
          <div className="grid grid-cols-[2fr_1.5fr_1fr_0.8fr_0.8fr_80px] px-7 py-3 text-xs font-semibold text-ink-3 uppercase tracking-wider border-b border-border bg-surface-2 sticky top-0">
            <div>Name</div><div>Role</div><div>Layer</div><div>Added</div><div>Due</div><div></div>
          </div>
          {loading
            ? <div className="py-20 text-center text-ink-3 text-sm animate-pulse">Loading…</div>
            : contacts.map(c => {
                const due = getDueStatus(c, overrides)
                const dueColor = due.status === "overdue" ? "#B53030" : due.status === "soon" ? "#9C5A10" : "#256040"
                return (
                  <div key={c.id} onClick={() => setDetail(c)}
                    className="grid grid-cols-[2fr_1.5fr_1fr_0.8fr_0.8fr_80px] px-7 py-3 border-b border-border hover:bg-surface cursor-pointer items-center group transition-colors">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                        style={{background: LAYER_COLORS[c.layer]+"18", color: LAYER_COLORS[c.layer]}}>
                        {initials(c.first_name, c.last_name)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">{c.first_name} {c.last_name}</div>
                        {c.email && <div className="text-xs text-ink-3 truncate">{c.email}</div>}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm truncate text-ink-2">{c.role || "—"}</div>
                      <div className="text-xs text-ink-3 truncate">{c.company || ""}</div>
                    </div>
                    <div><span className="text-xs font-semibold px-2 py-1 rounded-full" style={{background: LAYER_COLORS[c.layer]+"14", color: LAYER_COLORS[c.layer]}}>{c.layer}</span></div>
                    <div className="text-xs text-ink-3">{ago(c.created_at)}</div>
                    <div><span className="text-xs font-mono font-semibold px-2 py-1 rounded-md" style={{background: dueColor+"12", color: dueColor}}>{due.label}</span></div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
                      <button onClick={async () => {
                        await fetch("/api/contacts", { method: "DELETE", headers: {"Content-Type":"application/json"}, body: JSON.stringify({ id: c.id }) })
                        toast.success("Removed"); fetchData()
                      }} className="w-7 h-7 rounded border border-border text-ink-3 hover:border-red-300 hover:text-red-500 text-xs transition flex items-center justify-center">×</button>
                    </div>
                  </div>
                )
              })
          }
          {/* Pagination */}
          {total > LIMIT && (
            <div className="flex items-center justify-center gap-4 py-6 text-sm text-ink-2">
              <button disabled={page === 1} onClick={() => setPage(p => p - 1)}
                className="px-4 py-2 border border-border rounded-lg disabled:opacity-40 hover:bg-surface-2 transition">← Prev</button>
              <span className="font-mono text-xs text-ink-3">{(page-1)*LIMIT+1}–{Math.min(page*LIMIT,total)} of {total.toLocaleString()}</span>
              <button disabled={page * LIMIT >= total} onClick={() => setPage(p => p + 1)}
                className="px-4 py-2 border border-border rounded-lg disabled:opacity-40 hover:bg-surface-2 transition">Next →</button>
            </div>
          )}
        </div>
      </div>
      {detail && <ContactDetailModal contact={detail} prefs={prefs} onClose={() => setDetail(null)} onRefresh={fetchData} onMarkDone={async (id) => { await fetch("/api/contacts/mark-done", { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({ contact_id: id }) }); fetchData(); setDetail(null) }} />}
    </div>
  )
}
