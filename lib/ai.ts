import { GoogleGenerativeAI } from "@google/generative-ai"
import type { Contact, MemoryEntry } from "@/types"

function getGemini() {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) throw new Error("GEMINI_API_KEY not set")
  return new GoogleGenerativeAI(apiKey)
}

/**
 * Before sending a reminder, generate contextual nudge.
 * "You haven't spoken to Priya in 9 days. Last time: she was closing a Series A — worth a check-in."
 */
export async function generateReminderContext(
  contact: Contact,
  memories: MemoryEntry[],
  daysSince: number
): Promise<string> {
  if (!memories.length) {
    return `You haven't spoken to ${contact.first_name} in ${daysSince} day${daysSince !== 1 ? "s" : ""}.`
  }

  const genAI = getGemini()
  const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" })
  const recentNotes = memories.slice(0, 5).map(m => m.content).join("\n")

  const prompt = `You are a personal CRM assistant. Write a single warm 1-2 sentence reminder nudge for someone who needs to reach out to a contact. Reference the context. No preamble, just the nudge.

Contact: ${contact.first_name} ${contact.last_name} (${contact.layer})
Days since last contact: ${daysSince}
Recent notes:
${recentNotes}`

  const result = await model.generateContent(prompt)
  return result.response.text().trim()
}

/**
 * After user logs an interaction, generate a structured memory summary.
 */
export async function generateMemorySummary(
  contact: Contact,
  interactionNote: string,
  previousMemories: MemoryEntry[]
): Promise<string> {
  const genAI = getGemini()
  const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" })
  const context = previousMemories.slice(0, 3).map(m => m.content).join("\n")

  const prompt = `You are a CRM memory assistant. Summarize an interaction note into a clean 2-4 sentence memory entry. Cover: what was discussed, any commitments/next steps, and useful context for future conversations. No fluff.

Contact: ${contact.first_name} ${contact.last_name} | Layer: ${contact.layer} | Company: ${contact.company ?? "unknown"}
Previous context: ${context || "none"}
New interaction note: ${interactionNote}`

  const result = await model.generateContent(prompt)
  return result.response.text().trim()
}

/**
 * Generate a pre-outreach context brief.
 * "Key things to know before you call Priya."
 */
export async function generateContextSnapshot(
  contact: Contact,
  memories: MemoryEntry[]
): Promise<string> {
  const genAI = getGemini()
  const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" })

  const timeline = memories
    .slice(0, 10)
    .map(m => `[${m.created_at.slice(0, 10)}] ${m.content}`)
    .join("\n")

  const prompt = `You are a personal relationship intelligence assistant. Write a concise pre-outreach context brief as 3-5 bullet points. Be specific. No filler.

Contact: ${contact.first_name} ${contact.last_name}
Layer: ${contact.layer} | Company: ${contact.company ?? "?"} | Role: ${contact.role ?? "?"}
Memory timeline:
${timeline || "No notes yet."}`

  const result = await model.generateContent(prompt)
  return result.response.text().trim()
}
