"use client"
import { useEffect, useRef } from "react"
import { motion } from "framer-motion"

const OPTIONS = [{ label: "3 days", days: 3 }, { label: "1 week", days: 7 }, { label: "2 weeks", days: 14 }, { label: "1 month", days: 30 }]

export default function SnoozeMenu({ x, y, onSnooze, onClose }: { x: number; y: number; onSnooze: (days: number) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose() }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [onClose])
  const left = Math.min(x, window.innerWidth - 160)
  const top  = Math.min(y + 8, window.innerHeight - 200)
  return (
    <motion.div ref={ref} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.1 }}
      style={{ position: "fixed", left, top, zIndex: 1000 }}
      className="bg-surface border border-border-2 rounded-xl shadow-lg p-1 w-40">
      <div className="px-3 py-1.5 text-xs text-ink-3 font-semibold uppercase tracking-wider">Snooze for…</div>
      {OPTIONS.map(o => (
        <button key={o.days} onClick={() => onSnooze(o.days)}
          className="w-full text-left px-3 py-2 text-sm text-ink-2 hover:bg-surface-2 hover:text-ink rounded-lg transition">
          {o.label}
        </button>
      ))}
    </motion.div>
  )
}
