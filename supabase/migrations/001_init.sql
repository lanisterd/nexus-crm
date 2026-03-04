-- NEXUS CRM v1 — paste into Supabase SQL Editor and Run
-- OR: supabase db push (if using Supabase CLI)

create extension if not exists "uuid-ossp";

-- ── CONTACTS ──────────────────────────────────────────────────────
create table if not exists public.contacts (
  id                    uuid primary key default uuid_generate_v4(),
  user_id               uuid not null references auth.users(id) on delete cascade,
  google_resource_name  text unique,
  first_name            text not null,
  last_name             text not null default '',
  email                 text,
  phone                 text,
  company               text,
  role                  text,
  layer                 text not null default 'Scouts'
                          check (layer in ('Inner Circle','Close Circle','Friends','Strategic','Scouts')),
  tags                  text[] not null default '{}',
  last_contacted_at     timestamptz,
  next_due_at           timestamptz not null default now(),
  snoozed_until         timestamptz,
  google_synced_at      timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index if not exists contacts_user_id_idx  on public.contacts(user_id);
create index if not exists contacts_due_idx      on public.contacts(user_id, next_due_at);
create index if not exists contacts_layer_idx    on public.contacts(user_id, layer);
create index if not exists contacts_email_idx    on public.contacts(user_id, email);
create index if not exists contacts_fts_idx on public.contacts
  using gin(to_tsvector('english',
    coalesce(first_name,'') || ' ' || coalesce(last_name,'') || ' ' ||
    coalesce(company,'') || ' ' || coalesce(role,'')));

-- ── MEMORY ENTRIES ────────────────────────────────────────────────
create table if not exists public.memory_entries (
  id               uuid primary key default uuid_generate_v4(),
  contact_id       uuid not null references public.contacts(id) on delete cascade,
  user_id          uuid not null references auth.users(id) on delete cascade,
  type             text not null default 'note'
                     check (type in ('note','interaction','ai_summary','context_snapshot')),
  content          text not null,
  ai_generated     boolean not null default false,
  interaction_date date,
  created_at       timestamptz not null default now()
);

create index if not exists memory_contact_idx on public.memory_entries(contact_id, created_at desc);

-- ── USER PREFERENCES ─────────────────────────────────────────────
create table if not exists public.user_prefs (
  id                  uuid primary key default uuid_generate_v4(),
  user_id             uuid not null unique references auth.users(id) on delete cascade,
  cadence_overrides   jsonb not null default '{}',
  digest_email        text,
  reminder_time       text not null default '08:00',
  timezone            text not null default 'UTC',
  onboarding_complete boolean not null default false,
  copy_on_open        boolean not null default true,
  browser_notifs      boolean not null default false
);

-- ── REMINDER LOGS ────────────────────────────────────────────────
create table if not exists public.reminder_logs (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  contact_id   uuid references public.contacts(id) on delete set null,
  sent_at      timestamptz not null default now(),
  channel      text not null check (channel in ('email','browser','apple_reminders')),
  digest_text  text not null default ''
);

create index if not exists reminder_logs_user_idx on public.reminder_logs(user_id, sent_at desc);

-- ── ROW LEVEL SECURITY ────────────────────────────────────────────
alter table public.contacts       enable row level security;
alter table public.memory_entries enable row level security;
alter table public.user_prefs     enable row level security;
alter table public.reminder_logs  enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename='contacts' and policyname='contacts_own') then
    create policy contacts_own  on public.contacts       for all using (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where tablename='memory_entries' and policyname='memory_own') then
    create policy memory_own    on public.memory_entries for all using (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where tablename='user_prefs' and policyname='prefs_own') then
    create policy prefs_own     on public.user_prefs     for all using (auth.uid() = user_id);
  end if;
  if not exists (select 1 from pg_policies where tablename='reminder_logs' and policyname='logs_own') then
    create policy logs_own      on public.reminder_logs  for all using (auth.uid() = user_id);
  end if;
end $$;

-- ── AUTO updated_at ───────────────────────────────────────────────
create or replace function update_updated_at()
returns trigger language plpgsql as
$body$
begin new.updated_at = now(); return new; end;
$body$;

drop trigger if exists contacts_updated_at on public.contacts;
create trigger contacts_updated_at
  before update on public.contacts
  for each row execute function update_updated_at();

-- ── SETUP SUPPORT (add to user_prefs) ────────────────────────────
-- Run this separately if you already ran the first migration

alter table public.user_prefs
  add column if not exists setup_complete boolean not null default false,
  add column if not exists api_keys       jsonb   not null default '{}';
