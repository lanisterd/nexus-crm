import { differenceInDays, addDays, formatDistanceToNow } from "date-fns"
import type { Contact, Layer, DueStatus } from "@/types"
import { LAYER_CADENCE_DAYS } from "@/types"

/**
 * REMINDER LOGIC
 *
 * Urgency score = days_overdue / cadence_days
 *
 * Examples:
 *   Inner Circle (cadence 7d), 7d overdue  → score 1.0  ← always surfaces first
 *   Close Circle (cadence 14d), 7d overdue → score 0.5
 *   Friend       (cadence 30d), 7d overdue → score 0.23
 *   Strategic    (cadence 90d), 7d overdue → score 0.08
 *
 * This means tighter circles always rank above looser ones
 * even if the looser one has been overdue longer in absolute days.
 */
export function getDueStatus(
  contact: Contact,
  cadenceOverrides: Partial<Record<Layer, number>> = {}
): DueStatus {
  const cadence = cadenceOverrides[contact.layer] ?? LAYER_CADENCE_DAYS[contact.layer]
  const now = new Date()

  // Snooze overrides next_due_at if in the future
  const effectiveDue = contact.snoozed_until
    ? new Date(Math.max(new Date(contact.snoozed_until).getTime(), new Date(contact.next_due_at).getTime()))
    : new Date(contact.next_due_at)

  const days = differenceInDays(effectiveDue, now)
  const urgencyScore = days < 0 ? Math.abs(days) / cadence : 0

  let status: DueStatus["status"]
  let label: string

  if (days < 0) {
    status = "overdue"
    const abs = Math.abs(days)
    label = abs === 1 ? "1d overdue" : `${abs}d overdue`
  } else if (days === 0) {
    status = "soon"
    label = "Due today"
  } else if (days <= 7) {
    status = "soon"
    label = days === 1 ? "Tomorrow" : `In ${days}d`
  } else if (days <= 30) {
    status = "ok"
    label = `In ${Math.round(days / 7)}w`
  } else {
    status = "ok"
    label = `In ${Math.round(days / 30)}mo`
  }

  return { status, days, label, urgencyScore }
}

export function calcNextDueDate(
  layer: Layer,
  cadenceOverrides: Partial<Record<Layer, number>> = {}
): Date {
  const cadence = cadenceOverrides[layer] ?? LAYER_CADENCE_DAYS[layer]
  return addDays(new Date(), cadence)
}

export function sortByUrgency(contacts: Contact[], cadenceOverrides: Partial<Record<Layer, number>> = {}) {
  return [...contacts].sort((a, b) => {
    const da = getDueStatus(a, cadenceOverrides)
    const db = getDueStatus(b, cadenceOverrides)
    // Overdue always before soon, sort by urgency score desc
    if (da.status === "overdue" && db.status !== "overdue") return -1
    if (db.status === "overdue" && da.status !== "overdue") return 1
    return db.urgencyScore - da.urgencyScore
  })
}

export function buildDigestText(
  overdue: Contact[],
  soon: Contact[],
  cadenceOverrides: Partial<Record<Layer, number>> = {}
): string {
  const d = new Date().toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" })
  let text = `Nexus Follow-ups — ${d}\n${"─".repeat(36)}\n\n`

  if (overdue.length) {
    text += `OVERDUE (${overdue.length})\n`
    for (const c of overdue) {
      const due = getDueStatus(c, cadenceOverrides)
      text += `• ${c.first_name} ${c.last_name}  [${c.layer}]  ${due.label}\n`
      if (c.last_contacted_at) {
        const daysAgo = differenceInDays(new Date(), new Date(c.last_contacted_at))
        text += `  Last spoke: ${daysAgo}d ago\n`
      }
    }
    text += "\n"
  }

  if (soon.length) {
    text += `DUE SOON (${soon.length})\n`
    for (const c of soon) {
      const due = getDueStatus(c, cadenceOverrides)
      text += `• ${c.first_name} ${c.last_name}  [${c.layer}]  ${due.label}\n`
    }
    text += "\n"
  }

  if (!overdue.length && !soon.length) {
    text += "✓ All follow-ups on track — nothing urgent today.\n\n"
  }

  text += "Open Nexus to mark contacts as done."
  return text
}
