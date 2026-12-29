-- ============================================================
-- Menetekel RentTrack — release 3
-- Automatic Paybill matching, phone alerts, SMS reminders,
-- tenant links and the WhatsApp assistant.
-- Run ONCE in: Supabase dashboard → SQL Editor → New query.
-- Safe to run twice. Run it AFTER supabase-release-2.sql.
-- ============================================================

-- 1. The ledger learns one more way for money to arrive: 'c2b', a payment the
--    tenant made to the Paybill by themselves. Only the server can write one.
alter table public.payments drop constraint if exists payments_source_check;
alter table public.payments add constraint payments_source_check
  check (source in ('stk', 'csv', 'manual', 'reversal', 'c2b'));

-- 2. Every Paybill payment Safaricom tells us about, matched to a unit or not.
create table if not exists public.paybill (
  trans_id text primary key check (length(trans_id) between 6 and 40),
  amount int not null check (amount > 0),
  account text not null default '',
  payer text not null default '',
  paid_on text not null,
  status text not null default 'new' check (status in ('new', 'recorded', 'waiting', 'ignored')),
  payment_id uuid,
  note text,
  handled_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists paybill_waiting_idx on public.paybill (created_at) where status in ('new', 'waiting');
alter table public.paybill enable row level security;
drop policy if exists "manager read paybill" on public.paybill;
create policy "manager read paybill" on public.paybill for select using (public.is_manager());

-- 3. Private links for tenants. Only a fingerprint of each link is kept, so the
--    links themselves can't be read back from here.
create table if not exists public.tenant_links (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  floor int not null,
  unit text not null,
  tenant text not null,
  created_by uuid,
  created_at timestamptz not null default now(),
  last_seen timestamptz,
  ended_at timestamptz
);
create unique index if not exists tenant_links_one on public.tenant_links (floor, unit) where ended_at is null;
alter table public.tenant_links enable row level security;
drop policy if exists "manager read links" on public.tenant_links;
create policy "manager read links" on public.tenant_links for select using (public.is_manager());

-- 4. Phones that asked for alerts. Server only.
create table if not exists public.push_subs (
  endpoint text primary key check (length(endpoint) <= 1000),
  keys jsonb not null,
  who uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;

-- 5. Every automatic reminder. The unique rule means nobody gets the same one twice.
create table if not exists public.reminders (
  id bigint generated always as identity primary key,
  kind text not null,
  year int not null, month int not null, floor int not null, unit text not null,
  status text not null default 'sending' check (status in ('sending', 'sent', 'failed')),
  note text,
  at timestamptz not null default now(),
  unique (kind, year, month, floor, unit)
);
alter table public.reminders enable row level security;
drop policy if exists "manager read reminders" on public.reminders;
create policy "manager read reminders" on public.reminders for select using (public.is_manager());

-- 6. Messages and tenant-page actions already dealt with, so none is handled
--    twice and nobody can flood the building. Server only; no message text is kept.
create table if not exists public.inbound (
  id text primary key check (length(id) <= 200),
  who text not null,
  kind text not null,
  at timestamptz not null default now()
);
create index if not exists inbound_who_idx on public.inbound (who, kind, at);
alter table public.inbound enable row level security;
