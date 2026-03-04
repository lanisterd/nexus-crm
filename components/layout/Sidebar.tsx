"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"

const NAV = [
  { label: "Follow-ups",       href: "/followups",     icon: "◉", group: "Network" },
  { label: "Contacts",         href: "/contacts",      icon: "○", group: "Network" },
  { label: "Map",              href: "/map",           icon: "◎", group: "Network" },
  { label: "Notifications",    href: "/notifications", icon: "◈", group: "Alerts"  },
  { label: "Memory",           href: "/memory",        icon: "◷", group: "Insights"},
  { label: "Settings",         href: "/settings",      icon: "⚙", group: "Config"  },
]

const groups = ["Network","Alerts","Insights","Config"]

export default function Sidebar({ active, overdueCount, total }: { active: string; overdueCount: number; total: number }) {
  const path = usePathname()
  return (
    <aside className="w-52 min-w-52 bg-surface border-r border-border flex flex-col">
      <div className="px-5 pt-6 pb-5 border-b border-border">
        <div className="font-serif text-2xl text-ink leading-none">Nexus</div>
        <div className="text-xs text-ink-3 tracking-widest uppercase font-semibold mt-1">Personal CRM</div>
      </div>
      <nav className="flex-1 py-3 overflow-y-auto">
        {groups.map(g => {
          const items = NAV.filter(n => n.group === g)
          return (
            <div key={g}>
              <div className="px-5 pt-3 pb-1 text-xs text-ink-3 font-semibold tracking-widest uppercase">{g}</div>
              {items.map(item => {
                const isActive = path.startsWith(item.href)
                return (
                  <Link key={item.href} href={item.href}
                    className={`flex items-center gap-2 px-5 py-2 text-sm transition-colors border-r-2
                      ${isActive ? "text-ink font-semibold border-ink bg-surface-2" : "text-ink-2 border-transparent hover:text-ink hover:bg-surface-2"}`}>
                    <span className="text-xs w-4 text-center opacity-60">{item.icon}</span>
                    {item.label}
                    {item.label === "Follow-ups" && overdueCount > 0 && (
                      <span className="ml-auto bg-red-600 text-white text-xs font-bold px-1.5 py-0.5 rounded-full font-mono">{overdueCount}</span>
                    )}
                  </Link>
                )
              })}
            </div>
          )
        })}
      </nav>
      <div className="px-5 py-4 border-t border-border">
        <div className="text-xs text-ink-3 font-semibold tracking-wider uppercase">Network</div>
        <div className="font-serif text-3xl text-ink mt-1">{total.toLocaleString()}</div>
      </div>
    </aside>
  )
}
