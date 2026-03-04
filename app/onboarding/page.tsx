"use client"
import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { useRouter } from "next/navigation"
import { LAYERS, LAYER_COLORS, LAYER_CADENCE_DAYS, type Layer, type GoogleRawContact } from "@/types"
import toast from "react-hot-toast"

type Assignment = { google_resource_name: string; layer: Layer }

export default function OnboardingPage() {
  const router = useRouter()
  const [step, setStep] = useState<"syncing"|"bulk"|"cards"|"saving">("syncing")
  const [rawContacts, setRawContacts] = useState<GoogleRawContact[]>([])
  const [assignments, setAssignments] = useState<Map<string, Layer>>(new Map())
  const [cardIdx, setCardIdx] = useState(0)
  const [bulkQuery, setBulkQuery] = useState("")
  const [bulkLayer, setBulkLayer] = useState<Layer>("Strategic")
  const [totalInGoogle, setTotalInGoogle] = useState(0)
  const [dragDir, setDragDir] = useState(0)

  useEffect(() => {
    fetch("/api/contacts/sync", { method: "POST" })
      .then(r => r.json())
      .then(data => {
        setRawContacts(data.contacts ?? [])
        setTotalInGoogle(data.total_in_google ?? 0)
        const pre = new Map<string, Layer>()
        ;(data.contacts ?? []).forEach((c: GoogleRawContact) => {
          if (c.detected_layer) pre.set(c.google_resource_name, c.detected_layer)
        })
        setAssignments(pre)
        setStep("bulk")
      })
      .catch(() => { toast.error("Could not reach Google Contacts"); setStep("bulk") })
  }, [])

  const filteredMatches = rawContacts.filter(c => {
    if (!bulkQuery) return false
    const q = bulkQuery.toLowerCase()
    return c.company?.toLowerCase().includes(q) ||
           c.email?.toLowerCase().includes(q) ||
           `${c.first_name} ${c.last_name}`.toLowerCase().includes(q)
  })

  const handleBulkAssign = () => {
    if (!bulkQuery) return
    const updated = new Map(assignments)
    filteredMatches.forEach(c => updated.set(c.google_resource_name, bulkLayer))
    setAssignments(updated)
    toast.success(`${filteredMatches.length} contacts → ${bulkLayer}`)
    setBulkQuery("")
  }

  const unassigned = rawContacts.filter(c => !assignments.has(c.google_resource_name))
  const currentCard = unassigned[cardIdx]

  const assignCard = (layer: Layer) => {
    const updated = new Map(assignments)
    updated.set(currentCard.google_resource_name, layer)
    setAssignments(updated)
    setCardIdx(i => Math.min(i, unassigned.length - 2))
  }

  const handleSave = async () => {
    setStep("saving")
    // Unassigned defaults to Scouts
    const all = [...rawContacts]
    const finalAssignments: Assignment[] = all.map(c => ({
      google_resource_name: c.google_resource_name,
      layer: assignments.get(c.google_resource_name) ?? "Scouts",
    }))
    const res = await fetch("/api/contacts/bulk-assign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contacts: rawContacts, assignments: finalAssignments }),
    })
    if (res.ok) {
      const d = await res.json()
      toast.success(`${d.inserted} contacts imported!`)
      router.push("/followups")
    } else {
      toast.error("Import failed — please try again")
      setStep("cards")
    }
  }

  const layerCounts = LAYERS.reduce((acc, l) => {
    acc[l] = Array.from(assignments.values()).filter(v => v === l).length
    return acc
  }, {} as Record<Layer, number>)

  // ── Syncing screen ───────────────────────────────────────────────
  if (step === "syncing") return (
    <div className="min-h-screen bg-bg flex items-center justify-center">
      <div className="text-center">
        <div className="text-5xl mb-4" style={{animation:"spin 1.5s linear infinite",display:"inline-block"}}>⟳</div>
        <div className="font-serif text-2xl text-ink mt-2">Connecting to Google Contacts…</div>
        <div className="text-ink-3 text-sm mt-2">This may take a moment for large contact lists</div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-bg">
      <div className="max-w-3xl mx-auto px-6 py-12">

        {/* Header */}
        <div className="flex items-start justify-between mb-10">
          <div>
            <div className="font-serif text-4xl text-ink">Set up your network</div>
            <div className="text-ink-2 text-sm mt-2">
              {totalInGoogle.toLocaleString()} contacts found · assign circles to set reminder frequency
            </div>
          </div>
          <div className="font-serif text-5xl text-ink-3/30">Nexus</div>
        </div>

        {/* Step tabs */}
        <div className="flex gap-1 bg-surface-2 p-1 rounded-xl mb-8 w-fit">
          {(["bulk","cards"] as const).map((s, i) => (
            <button key={s} onClick={() => s !== "syncing" && setStep(s)}
              className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all ${step === s
                ? "bg-surface text-ink shadow-sm"
                : "text-ink-3 hover:text-ink-2"}`}>
              {i+1}. {s === "bulk" ? "Bulk assign" : `Card flip (${unassigned.length})`}
            </button>
          ))}
        </div>

        {/* ── BULK ASSIGN ─────────────────────────────────────────── */}
        {step === "bulk" && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            <div className="bg-surface border border-border rounded-2xl p-6 mb-6 shadow-sm">
              <div className="font-serif text-xl mb-1">Bulk assign by keyword</div>
              <div className="text-ink-3 text-xs mb-5">Type a company, domain, or name — assign the whole group at once</div>

              <div className="flex gap-3 mb-4">
                <input
                  value={bulkQuery}
                  onChange={e => setBulkQuery(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleBulkAssign()}
                  placeholder="e.g. Sequoia, @google.com, YCombinator…"
                  className="flex-1 bg-surface-2 border border-border rounded-xl px-4 py-3 text-sm font-sans text-ink outline-none focus:border-ink-2 transition"
                />
                <select value={bulkLayer} onChange={e => setBulkLayer(e.target.value as Layer)}
                  className="bg-surface-2 border border-border rounded-xl px-3 py-3 text-sm font-sans text-ink outline-none">
                  {LAYERS.map(l => <option key={l} value={l}>{l}</option>)}
                </select>
                <button onClick={handleBulkAssign}
                  className="bg-ink text-white px-5 py-3 rounded-xl text-sm font-semibold hover:bg-ink/80 transition">
                  Assign
                </button>
              </div>

              {bulkQuery && (
                <div className="text-xs text-ink-3 font-mono">
                  {filteredMatches.length} contacts match "{bulkQuery}"
                </div>
              )}
            </div>

            {/* Layer distribution */}
            <div className="grid grid-cols-5 gap-3 mb-8">
              {LAYERS.map(l => (
                <div key={l} className="bg-surface border border-border rounded-xl p-4 text-center shadow-sm">
                  <div className="w-3 h-3 rounded-full mx-auto mb-2" style={{ background: LAYER_COLORS[l] }} />
                  <div className="text-xs font-semibold text-ink leading-tight">{l}</div>
                  <div className="font-mono text-2xl text-ink mt-1 font-bold">{layerCounts[l]}</div>
                  <div className="text-xs text-ink-3 mt-0.5">/{LAYER_CADENCE_DAYS[l]}d</div>
                </div>
              ))}
            </div>

            <div className="flex justify-between items-center">
              <div className="text-xs text-ink-3 font-mono">{unassigned.length} unassigned (will default to Scouts)</div>
              <div className="flex gap-3">
                <button onClick={handleSave}
                  className="border border-border text-ink-2 px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-surface-2 transition">
                  Save & skip cards
                </button>
                <button onClick={() => setStep("cards")}
                  className="bg-ink text-white px-6 py-2.5 rounded-xl text-sm font-semibold hover:bg-ink/80 transition">
                  Continue →
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* ── CARD FLIP ───────────────────────────────────────────── */}
        {step === "cards" && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
            {unassigned.length === 0 ? (
              <div className="text-center py-20">
                <div className="text-6xl mb-6">✓</div>
                <div className="font-serif text-3xl mb-3">All contacts assigned</div>
                <div className="text-ink-2 text-sm mb-10">{assignments.size} contacts ready to import</div>
                <button onClick={handleSave}
                  className="bg-ink text-white px-10 py-4 rounded-2xl text-base font-semibold hover:bg-ink/80 transition">
                  Import to Nexus →
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between mb-5">
                  <div className="text-sm text-ink-3 font-mono">{cardIdx + 1} / {unassigned.length} remaining</div>
                  <button onClick={handleSave}
                    className="text-ink-3 text-xs hover:text-ink-2 border border-border px-3 py-1.5 rounded-lg transition">
                    Save & finish early
                  </button>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div key={currentCard?.google_resource_name}
                    initial={{ opacity: 0, x: 50 * (dragDir || 1) }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -50 * (dragDir || 1) }}
                    transition={{ duration: 0.16, ease: "easeOut" }}
                    className="bg-surface border border-border rounded-2xl p-8 mb-6 shadow-sm"
                  >
                    <div className="flex items-start gap-5 mb-8">
                      <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-bold bg-surface-2 text-ink-2 flex-shrink-0">
                        {(currentCard?.first_name[0] ?? "") + (currentCard?.last_name[0] ?? "")}
                      </div>
                      <div className="flex-1">
                        <div className="font-serif text-3xl">{currentCard?.first_name} {currentCard?.last_name}</div>
                        <div className="text-ink-2 text-sm mt-1">
                          {[currentCard?.role, currentCard?.company].filter(Boolean).join(" @ ") || "—"}
                        </div>
                        {currentCard?.email && <div className="text-ink-3 text-xs mt-1">{currentCard.email}</div>}
                      </div>
                    </div>

                    <div className="text-xs text-ink-3 mb-3 font-semibold tracking-widest uppercase">Assign to circle</div>
                    <div className="grid grid-cols-5 gap-2">
                      {LAYERS.map((l) => (
                        <button key={l} onClick={() => { setDragDir(1); assignCard(l) }}
                          className="flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all text-xs font-semibold hover:scale-105"
                          style={{ borderColor: LAYER_COLORS[l] + "40", color: LAYER_COLORS[l], background: LAYER_COLORS[l] + "10" }}>
                          <div className="w-3 h-3 rounded-full" style={{ background: LAYER_COLORS[l] }} />
                          <span className="text-center leading-tight">{l}</span>
                          <span className="font-mono text-ink-3">{LAYER_CADENCE_DAYS[l]}d</span>
                        </button>
                      ))}
                    </div>
                  </motion.div>
                </AnimatePresence>

                <div className="flex justify-between items-center">
                  <button onClick={() => { setDragDir(-1); assignCard("Scouts") }}
                    className="text-ink-3 text-sm hover:text-ink-2 transition">
                    ← Skip (→ Scouts)
                  </button>
                  <div className="flex gap-1">
                    {Array.from({ length: Math.min(unassigned.length, 10) }).map((_, i) => (
                      <div key={i} className={`w-1.5 h-1.5 rounded-full transition-colors ${i === cardIdx % 10 ? "bg-ink" : "bg-border-2"}`} />
                    ))}
                  </div>
                </div>
              </>
            )}
          </motion.div>
        )}

        {/* ── SAVING ──────────────────────────────────────────────── */}
        {step === "saving" && (
          <div className="text-center py-24">
            <div className="text-5xl mb-5" style={{animation:"spin 1.5s linear infinite",display:"inline-block"}}>⟳</div>
            <div className="font-serif text-2xl">Importing {assignments.size.toLocaleString()} contacts…</div>
            <div className="text-ink-3 text-sm mt-2">This may take a few seconds for large lists</div>
          </div>
        )}
      </div>
    </div>
  )
}
