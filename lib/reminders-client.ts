import { differenceInDays, addDays } from "date-fns"
import type { Contact, Layer, DueStatus } from "@/types"
import { LAYER_CADENCE_DAYS } from "@/types"

export function getDueStatus(contact: Contact, cadenceOverrides: Partial<Record<Layer,number>> = {}): DueStatus {
  const cadence = cadenceOverrides[contact.layer] ?? LAYER_CADENCE_DAYS[contact.layer]
  const now = new Date()
  const effectiveDue = contact.snoozed_until
    ? new Date(Math.max(new Date(contact.snoozed_until).getTime(), new Date(contact.next_due_at).getTime()))
    : new Date(contact.next_due_at)
  const days = differenceInDays(effectiveDue, now)
  const urgencyScore = days < 0 ? Math.abs(days) / cadence : 0
  let status: DueStatus["status"], label: string
  if (days < 0) { status = "overdue"; const a = Math.abs(days); label = a === 1 ? "1d overdue" : `${a}d overdue` }
  else if (days === 0) { status = "soon"; label = "Due today" }
  else if (days <= 7)  { status = "soon"; label = days === 1 ? "Tomorrow" : `In ${days}d` }
  else if (days <= 30) { status = "ok";   label = `In ${Math.round(days/7)}w` }
  else                 { status = "ok";   label = `In ${Math.round(days/30)}mo` }
  return { status, days, label, urgencyScore }
}

export function sortByUrgency(contacts: Contact[], overrides: Partial<Record<Layer,number>> = {}) {
  return [...contacts].sort((a, b) => {
    const da = getDueStatus(a, overrides), db = getDueStatus(b, overrides)
    if (da.status === "overdue" && db.status !== "overdue") return -1
    if (db.status === "overdue" && da.status !== "overdue") return 1
    return db.urgencyScore - da.urgencyScore
  })
}

export function buildDigestText(overdue: Contact[], soon: Contact[], overrides: Partial<Record<Layer,number>> = {}) {
  const d = new Date().toLocaleDateString("en", { weekday:"long", month:"long", day:"numeric" })
  let text = `Nexus Follow-ups — ${d}\n${"─".repeat(36)}\n\n`
  if (overdue.length) {
    text += `OVERDUE (${overdue.length})\n`
    overdue.forEach(c => { const due = getDueStatus(c, overrides); text += `• ${c.first_name} ${c.last_name}  [${c.layer}]  ${due.label}\n` })
    text += "\n"
  }
  if (soon.length) {
    text += `DUE SOON (${soon.length})\n`
    soon.forEach(c => { const due = getDueStatus(c, overrides); text += `• ${c.first_name} ${c.last_name}  [${c.layer}]  ${due.label}\n` })
    text += "\n"
  }
  if (!overdue.length && !soon.length) text += "✓ All follow-ups on track.\n\n"
  text += "Open Nexus to mark contacts as done."
  return text
}
