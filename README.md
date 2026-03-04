# Nexus CRM

Personal relationship intelligence for founders. 2,500+ contacts, layer-based reminders, Gemini AI memory.

## Stack
- **Next.js 14** App Router + TypeScript
- **Supabase** Postgres + Auth + RLS
- **Google People API** 2-way sync
- **Gemini 1.5 Flash** AI memory & context (free quota)
- **Vercel** hosting + daily cron at 8am

## Reminder Logic
| Layer | Cadence | Urgency |
|---|---|---|
| Inner Circle | 7d | Highest — always surfaces first |
| Close Circle | 14d | High |
| Friends | 30d | Medium |
| Strategic | 90d | Low |
| Scouts | 180d | Lowest |

**Urgency score** = `days_overdue / cadence_days`
Inner Circle overdue 7d → score 1.0. Friend overdue 7d → score 0.23.
Tighter circles always surface above looser ones.

## Memory System
Per-contact timeline:
- `note` — manual notes
- `interaction` — logged interactions (what you discussed)
- `ai_summary` — Gemini summary after you log an interaction
- `context_snapshot` — pre-outreach brief ("key things to know before calling Priya")

Only label + notes field sync to Google. Full memory stays in Nexus only.

## Setup (10 min to live)

### 1. Clone & install
```bash
git clone https://github.com/lanisterd/nexus-crm.git
cd nexus-crm
npm install
```

### 2. Environment
```bash
cp .env.example .env.local
# Fill in all 6 values
```

### 3. Database — Supabase SQL Editor
Paste `supabase/migrations/001_init.sql` → Run

### 4. Google Cloud Console (already done)
Add redirect URIs in Credentials → OAuth 2.0 Client ID:
- `http://localhost:3000/api/auth/callback/google`
- `https://YOUR-APP.vercel.app/api/auth/callback/google`

### 5. Gemini API Key
Get free key: https://aistudio.google.com/app/apikey
Add as `GEMINI_API_KEY` in env

### 6. Run locally
```bash
npm run dev
# Visit http://localhost:3000
```

### 7. Deploy to Vercel
```bash
git add . && git commit -m "init" && git push
```
Import at vercel.com → add all env vars → deploy.
The `vercel.json` cron runs `/api/reminders/cron` daily at 8am.

## ⚠️ Security
Rotate your Google Client Secret and Supabase service role key —
they were shared in a public chat. Generate new ones before production.
