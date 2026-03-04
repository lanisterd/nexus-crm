"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"

export default function TopBar({ title, actions, onSearch }: {
  title: string
  actions?: React.ReactNode
  onSearch?: (q: string) => void
}) {
  const [q, setQ] = useState("")
  return (
    <div className="h-14 bg-surface border-b border-border flex items-center px-7 gap-3 flex-shrink-0">
      <div className="font-serif text-lg flex-1 tracking-tight">{title}</div>
      {onSearch && (
        <div className="flex items-center gap-2 bg-surface-2 border border-border rounded-lg px-3 py-2 w-52">
          <span className="text-ink-3 text-sm">⌕</span>
          <input value={q} onChange={e => { setQ(e.target.value); onSearch(e.target.value) }}
            placeholder="Search…"
            className="bg-transparent border-none outline-none text-sm font-sans text-ink placeholder:text-ink-3 w-full" />
        </div>
      )}
      {actions}
    </div>
  )
}
