"use client"
import { useState } from "react"
import toast from "react-hot-toast"

export default function ShareCard() {
  const [copied, setCopied] = useState(false)
  const url = typeof window !== "undefined" ? `${window.location.origin}/setup` : ""

  const copy = () => {
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true); toast.success("Link copied!")
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <div className="bg-surface border border-border rounded-xl overflow-hidden shadow-sm mb-5">
      <div className="px-5 py-3 bg-surface-2 border-b border-border text-xs font-semibold text-ink-2 uppercase tracking-wider">
        Share with friends
      </div>
      <div className="p-5">
        <p className="text-sm text-ink-2 mb-4 leading-relaxed">
          Anyone with this link can self-serve their own Nexus setup. They'll need their own Supabase + Google + Gemini keys.
        </p>
        <div className="flex gap-2">
          <div className="flex-1 bg-surface-2 border border-border rounded-xl px-4 py-2.5 text-sm font-mono text-ink-3 truncate">
            {url}
          </div>
          <button onClick={copy}
            className={`px-5 py-2.5 rounded-xl text-sm font-semibold transition ${copied ? "bg-green-600 text-white" : "bg-ink text-white hover:bg-ink/80"}`}>
            {copied ? "Copied!" : "Copy"}
          </button>
        </div>
        <p className="text-xs text-ink-3 mt-3">
          Each person runs their own Vercel deployment with their own database — data never mixes.
        </p>
      </div>
    </div>
  )
}
