"use client"
import { useState, useEffect, useRef, useCallback } from "react"
import { LAYERS, LAYER_COLORS, type Contact, type Layer } from "@/types"
import { getDueStatus } from "@/lib/reminders-client"
import { initials } from "@/lib/utils"
import Sidebar from "@/components/layout/Sidebar"
import TopBar from "@/components/layout/TopBar"
import ContactDetailModal from "@/components/contacts/ContactDetailModal"

type Node = { id: string; contact: Contact; x: number; y: number; vx: number; vy: number; targetR: number; layerIdx: number }

const RING_R = [60, 110, 165, 220, 270]

export default function MapPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [contacts, setContacts] = useState<Contact[]>([])
  const [prefs, setPrefs]       = useState<any>({})
  const [detail, setDetail]     = useState<Contact|null>(null)
  const [filter, setFilter]     = useState<Layer|null>(null)
  const [hoverId, setHoverId]   = useState<string|null>(null)
  const nodes    = useRef<Node[]>([])
  const zoom     = useRef(1)
  const pan      = useRef({ x: 0, y: 0 })
  const dragging = useRef(false)
  const dragFrom = useRef({ x: 0, y: 0 })
  const raf      = useRef<number>(0)

  useEffect(() => {
    Promise.all([
      fetch("/api/contacts?limit=500").then(r => r.json()),
      fetch("/api/prefs").then(r => r.json()),
    ]).then(([cr, pr]) => { setContacts(cr.contacts ?? []); setPrefs(pr) })
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return
    const W = canvas.parentElement!.offsetWidth
    const H = canvas.parentElement!.offsetHeight
    canvas.width = W; canvas.height = H
    const CX = W / 2, CY = H / 2

    nodes.current = contacts.map(c => {
      const li = LAYERS.indexOf(c.layer)
      const same = contacts.filter(x => x.layer === c.layer)
      const ci = same.indexOf(c)
      const angle = (2 * Math.PI * ci / Math.max(same.length, 1)) - Math.PI / 2
      const r = RING_R[li]
      return { id: c.id, contact: c, x: CX + r * Math.cos(angle), y: CY + r * Math.sin(angle), vx: 0, vy: 0, targetR: r, layerIdx: li }
    })

    const ctx = canvas.getContext("2d")!

    const step = () => {
      const W2 = canvas.width, H2 = canvas.height
      const CX2 = W2 / 2, CY2 = H2 / 2

      // Physics
      nodes.current.forEach(n => {
        const dx = n.x - CX2, dy = n.y - CY2
        const dist = Math.sqrt(dx*dx + dy*dy) || 1
        const pull = (dist - n.targetR) * 0.055
        n.vx -= (dx/dist) * pull; n.vy -= (dy/dist) * pull
        nodes.current.forEach(m => {
          if (m === n) return
          const ex = n.x - m.x, ey = n.y - m.y
          const ed = Math.sqrt(ex*ex + ey*ey) || 1
          if (ed < 34) { const f = (34-ed)*0.1; n.vx += ex/ed*f; n.vy += ey/ed*f }
        })
        n.vx *= 0.75; n.vy *= 0.75; n.x += n.vx; n.y += n.vy
      })

      // Draw
      ctx.clearRect(0, 0, W2, H2)
      ctx.save()
      ctx.translate(CX2 + pan.current.x, CY2 + pan.current.y)
      ctx.scale(zoom.current, zoom.current)
      const ox = -CX2, oy = -CY2

      // Rings
      LAYERS.forEach((l, i) => {
        const vis = !filter || filter === l
        ctx.beginPath(); ctx.arc(0, 0, RING_R[i], 0, Math.PI*2)
        ctx.strokeStyle = vis ? LAYER_COLORS[l] + "30" : "#00000008"
        ctx.lineWidth = 1; ctx.setLineDash([4,6]); ctx.stroke(); ctx.setLineDash([])
        if (vis) {
          ctx.fillStyle = LAYER_COLORS[l] + "60"
          ctx.font = "600 9px 'Albert Sans', sans-serif"
          ctx.textAlign = "center"
          ctx.fillText(l.toUpperCase(), 0, -(RING_R[i]+10))
        }
      })

      // Center dot
      ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI*2)
      ctx.fillStyle = "#1B1916"; ctx.fill()
      ctx.fillStyle = "#fff"; ctx.font = "700 8px 'Albert Sans',sans-serif"
      ctx.textAlign = "center"; ctx.fillText("YOU", 0, 3)

      // Nodes
      nodes.current.forEach(n => {
        const c = n.contact
        const vis = !filter || filter === n.contact.layer
        const isHov = n.id === hoverId
        const due = getDueStatus(c, prefs.cadence_overrides ?? {})
        const nx = n.x - CX2, ny = n.y - CY2
        const color = LAYER_COLORS[c.layer]

        if (!vis) { ctx.beginPath(); ctx.arc(nx,ny,6,0,Math.PI*2); ctx.fillStyle="#00000012"; ctx.fill(); return }

        if (due.status === "overdue") {
          ctx.beginPath(); ctx.arc(nx,ny,isHov?18:15,0,Math.PI*2)
          ctx.strokeStyle="#B5303050"; ctx.lineWidth=1.5; ctx.stroke()
        }
        if (isHov) {
          ctx.beginPath(); ctx.arc(nx,ny,17,0,Math.PI*2)
          const g = ctx.createRadialGradient(nx,ny,4,nx,ny,17)
          g.addColorStop(0,color+"40"); g.addColorStop(1,color+"00")
          ctx.fillStyle=g; ctx.fill()
        }
        ctx.beginPath(); ctx.arc(nx,ny,isHov?14:12,0,Math.PI*2)
        ctx.fillStyle=color+(isHov?"28":"18"); ctx.fill()
        ctx.strokeStyle=color+(isHov?"CC":"70"); ctx.lineWidth=isHov?2:1.5; ctx.stroke()
        ctx.fillStyle=color; ctx.font=`700 ${isHov?10:9}px 'Albert Sans',sans-serif`
        ctx.textAlign="center"; ctx.fillText(initials(c.first_name,c.last_name),nx,ny+3.5)
        if (due.status !== "ok") {
          ctx.beginPath(); ctx.arc(nx+9,ny-9,3,0,Math.PI*2)
          ctx.fillStyle=due.status==="overdue"?"#B53030":"#9C5A10"; ctx.fill()
        }
      })
      ctx.restore()
      raf.current = requestAnimationFrame(step)
    }
    raf.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf.current)
  }, [contacts, prefs, filter, hoverId])

  const getNodeAt = (mx: number, my: number) => {
    const canvas = canvasRef.current; if (!canvas) return null
    const W = canvas.width, H = canvas.height, CX = W/2, CY = H/2
    const tx = (mx - CX - pan.current.x) / zoom.current + CX
    const ty = (my - CY - pan.current.y) / zoom.current + CY
    return nodes.current.find(n => Math.hypot(tx-n.x, ty-n.y) < 16) ?? null
  }

  return (
    <div className="flex h-screen bg-bg overflow-hidden">
      <Sidebar active="map" overdueCount={0} total={contacts.length} />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar title="Network Map" />
        <div className="flex-1 relative overflow-hidden m-5 rounded-2xl border border-border shadow-lg bg-surface">
          <canvas ref={canvasRef} style={{ width:"100%", height:"100%", cursor: hoverId ? "pointer" : dragging.current ? "grabbing" : "grab" }}
            onMouseMove={e => {
              const r = canvasRef.current!.getBoundingClientRect()
              if (dragging.current) { pan.current.x += e.clientX - dragFrom.current.x; pan.current.y += e.clientY - dragFrom.current.y; dragFrom.current = { x: e.clientX, y: e.clientY }; return }
              const n = getNodeAt(e.clientX - r.left, e.clientY - r.top)
              setHoverId(n ? n.id : null)
            }}
            onMouseDown={e => { dragging.current = true; dragFrom.current = { x: e.clientX, y: e.clientY } }}
            onMouseUp={e => { dragging.current = false }}
            onWheel={e => { zoom.current = Math.max(0.3, Math.min(3, zoom.current * (e.deltaY < 0 ? 1.1 : 0.9))) }}
            onClick={e => {
              const r = canvasRef.current!.getBoundingClientRect()
              const n = getNodeAt(e.clientX - r.left, e.clientY - r.top)
              if (n) setDetail(n.contact)
            }}
          />
          {/* Info overlay */}
          <div className="absolute top-4 left-4 bg-white/90 backdrop-blur-sm border border-border rounded-xl p-3.5">
            <div className="font-serif text-sm text-ink">Network Map</div>
            <div className="text-xs text-ink-3 mt-0.5">Drag · scroll to zoom · click to open</div>
          </div>
          {/* Controls */}
          <div className="absolute top-4 right-4 flex flex-col gap-2">
            {[["+",.25],["−",-.25],["⊙",0]].map(([label, delta]) => (
              <button key={label as string} onClick={() => delta ? zoom.current = Math.max(0.3,Math.min(3,zoom.current+Number(delta))) : (zoom.current=1,pan.current={x:0,y:0})}
                className="w-9 h-9 bg-white/90 backdrop-blur-sm border border-border rounded-xl text-ink-2 hover:bg-surface flex items-center justify-center text-base transition shadow-sm">
                {label}
              </button>
            ))}
          </div>
          {/* Layer filters */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
            {[null, ...LAYERS].map(l => (
              <button key={l ?? "all"} onClick={() => setFilter(l)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition backdrop-blur-sm ${filter === l
                  ? "bg-ink text-white border-ink"
                  : "bg-white/90 border-border text-ink-2 hover:bg-white"}`}>
                {l && <div className="w-2 h-2 rounded-full" style={{background: filter===l?"#fff":LAYER_COLORS[l]}} />}
                {l ?? "All"}
              </button>
            ))}
          </div>
        </div>
      </div>
      {detail && <ContactDetailModal contact={detail} prefs={prefs} onClose={() => setDetail(null)} onRefresh={() => {}} onMarkDone={async () => {}} />}
    </div>
  )
}
