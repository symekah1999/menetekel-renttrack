-- ============================================================
-- Menetekel RentTrack — release 2
-- Caretaker access, change history, repairs, water meters, move-outs,
-- shared settings and automatic backups.
-- Run ONCE in: Supabase dashboard → SQL Editor → New query.
-- Safe to run twice. Run it AFTER the earlier files, including supabase-expenses.sql.
-- ============================================================

-- 1. Who may do what. 'owner' and 'member' manage everything; 'caretaker'
--    records payments, water and repairs, and nothing else.
create or replace function public.is_manager()
returns boolean language sql stable security definer set search_path = public
as $$ select coalesce((select approved and role in ('owner', 'member') from public.profiles where id = auth.uid()), false) $$;

create or replace function public.is_caretaker()
returns boolean language sql stable security definer set search_path = public
as $$ select coalesce((select approved and role = 'caretaker' from public.profiles where id = auth.uid()), false) $$;

alter table public.profiles drop constraint if exists profiles_role_known;
alter table public.profiles add constraint profiles_role_known check (role in ('owner', 'member', 'caretaker'));

-- 2. Months: only managers open one. A caretaker may update one, but a trigger
--    refuses anything except the water charge.
drop policy if exists "approved insert" on public.months;
drop policy if exists "manager insert" on public.months;
create policy "manager insert" on public.months for insert with check (public.is_manager());

-- One unit's protected details, with "", 0, false and missing all treated as the same.
create or replace function public.month_row_guarded(x jsonb)
returns jsonb language sql immutable set search_path = public
as $$
  select jsonb_object_agg(k, case when coalesce(x ->> k, '') in ('', '0', 'false') then '' else x ->> k end)
  from unnest(array['floor','unit','rent','merged','tenant','phone','paid','receipt','vacant','idNo','email','moveIn','workplace','deposit','notes']) k
$$;

create or replace function public.months_guard()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null or public.is_manager() then return new; end if;
  if new.year <> old.year or new.month <> old.month
     or jsonb_typeof(new.data) <> 'array' or jsonb_array_length(new.data) <> jsonb_array_length(old.data)
     or exists (
       -- "all" matters: every unit must still be there exactly once
       (select public.month_row_guarded(x) from jsonb_array_elements(new.data) x)
       except all
       (select public.month_row_guarded(x) from jsonb_array_elements(old.data) x)
     )
     or exists (
       select 1 from jsonb_array_elements(new.data) x
       where coalesce(x ->> 'water', '0') !~ '^[0-9]{1,6}$'
     )
  then
    raise exception 'A caretaker can only change water charges.' using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists months_guard on public.months;
create trigger months_guard before update on public.months
  for each row execute function public.months_guard();

-- 3. Payments: a caretaker may add money by hand, never reverse it or import a statement.
drop policy if exists "approved insert payments" on public.payments;
create policy "approved insert payments"
  on public.payments for insert
  with check (
    created_by = auth.uid()
    and (
      (public.is_manager() and source in ('manual', 'csv', 'reversal'))
      or (public.is_caretaker() and source = 'manual' and amount between 1 and 250000 and reverses is null and checkout_id is null)
    )
  );

-- 4. Expenses are for managers.
drop policy if exists "approved read expenses" on public.expenses;
create policy "approved read expenses" on public.expenses for select using (public.is_manager());
drop policy if exists "approved insert expenses" on public.expenses;
create policy "approved insert expenses" on public.expenses for insert
  with check (public.is_manager() and created_by = auth.uid());

-- 5. Change history. Written only by the triggers below; nobody can add, edit or delete a line.
create table if not exists public.audit (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  who uuid,
  who_email text,
  year int, month int, floor int, unit text,
  field text not null,
  old text,
  new text
);
create index if not exists audit_at_idx on public.audit (at desc);
alter table public.audit enable row level security;
drop policy if exists "manager read audit" on public.audit;
create policy "manager read audit" on public.audit for select using (public.is_manager());

create or replace function public.months_audit()
returns trigger language plpgsql security definer set search_path = public
as $$
declare mail text;
begin
  select email into mail from public.profiles where id = auth.uid();
  if tg_op = 'INSERT' then
    insert into public.audit (who, who_email, year, month, field) values (auth.uid(), mail, new.year, new.month, 'opened');
    return new;
  end if;
  insert into public.audit (who, who_email, year, month, floor, unit, field, old, new)
  select auth.uid(), mail, new.year, new.month, (n ->> 'floor')::int, n ->> 'unit', k,
         -- private details are noted as changed, without keeping a second copy of them
         case when k in ('idNo', 'email', 'notes', 'phone') then null else o ->> k end,
         case when k in ('idNo', 'email', 'notes', 'phone') then null else n ->> k end
  from jsonb_array_elements(new.data) n
  join jsonb_array_elements(old.data) o on o ->> 'floor' = n ->> 'floor' and o ->> 'unit' = n ->> 'unit'
  cross join unnest(array['tenant','phone','rent','water','paid','vacant','idNo','email','moveIn','deposit','notes']) k
  where (case when coalesce(o ->> k, '') in ('', '0', 'false') then '' else o ->> k end)
     is distinct from (case when coalesce(n ->> k, '') in ('', '0', 'false') then '' else n ->> k end);
  return new;
end $$;
drop trigger if exists months_audit on public.months;
create trigger months_audit after insert or update on public.months
  for each row execute function public.months_audit();

create or replace function public.profiles_audit()
returns trigger language plpgsql security definer set search_path = public
as $$
declare mail text;
begin
  select email into mail from public.profiles where id = auth.uid();
  if new.approved is distinct from old.approved then
    insert into public.audit (who, who_email, unit, field, old, new) values (auth.uid(), mail, new.email, 'access', old.approved::text, new.approved::text);
  end if;
  if new.role is distinct from old.role then
    insert into public.audit (who, who_email, unit, field, old, new) values (auth.uid(), mail, new.email, 'role', old.role, new.role);
  end if;
  return new;
end $$;
drop trigger if exists profiles_audit on public.profiles;
create trigger profiles_audit after update on public.profiles
  for each row execute function public.profiles_audit();

-- 6. Repairs: anyone approved can report and update one. None is ever deleted.
create table if not exists public.repairs (
  id uuid primary key,
  floor int not null,
  unit text not null check (length(unit) <= 40), -- 'Shared areas' for the stairs, roof, gate
  title text not null check (length(title) between 1 and 120),
  detail text check (length(detail) <= 1000),
  urgent boolean not null default false,
  status text not null default 'open' check (status in ('open', 'doing', 'done')),
  cost int check (cost between 0 and 10000000),
  expense_id uuid,
  photo text check (length(photo) <= 400000),
  source text not null default 'app' check (source in ('app', 'whatsapp', 'tenant')),
  reported_at timestamptz not null default now(),
  done_at timestamptz,
  created_by uuid,
  updated_at timestamptz not null default now()
);
alter table public.repairs enable row level security;
drop policy if exists "approved read repairs" on public.repairs;
create policy "approved read repairs" on public.repairs for select using (public.is_approved());
drop policy if exists "approved add repairs" on public.repairs;
create policy "approved add repairs" on public.repairs for insert with check (public.is_approved() and created_by = auth.uid() and source = 'app');
drop policy if exists "approved update repairs" on public.repairs;
create policy "approved update repairs" on public.repairs for update using (public.is_approved()) with check (public.is_approved());

-- 7. Water meter readings: added, never edited. A wrong one is followed by a corrected one.
create table if not exists public.meter_readings (
  id uuid primary key,
  year int not null check (year between 2000 and 2100),
  month int not null check (month between 0 and 11),
  floor int not null,
  unit text not null check (length(unit) <= 40),
  prev numeric(12, 3) not null check (prev >= 0),
  now numeric(12, 3) not null check (now >= 0),
  charge int not null check (charge between 0 and 999999),
  photo text check (length(photo) <= 400000),
  created_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists meter_unit_idx on public.meter_readings (floor, unit, created_at);
alter table public.meter_readings enable row level security;
drop policy if exists "approved read meters" on public.meter_readings;
create policy "approved read meters" on public.meter_readings for select using (public.is_approved());
drop policy if exists "approved add meters" on public.meter_readings;
create policy "approved add meters" on public.meter_readings for insert with check (public.is_approved() and created_by = auth.uid());

-- 8. Move-outs: the final account for a tenant who has left. Managers only.
create table if not exists public.moveouts (
  id uuid primary key,
  floor int not null,
  unit text not null check (length(unit) <= 40),
  tenant text not null check (length(tenant) <= 200),
  data jsonb not null,
  created_by uuid,
  created_at timestamptz not null default now()
);
alter table public.moveouts enable row level security;
drop policy if exists "manager read moveouts" on public.moveouts;
create policy "manager read moveouts" on public.moveouts for select using (public.is_manager());
drop policy if exists "manager add moveouts" on public.moveouts;
create policy "manager add moveouts" on public.moveouts for insert with check (public.is_manager() and created_by = auth.uid());

-- 9. Shared settings: water price, planned rent changes, reminders.
create table if not exists public.settings (
  id text primary key check (length(id) <= 60),
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.settings enable row level security;
drop policy if exists "approved read settings" on public.settings;
create policy "approved read settings" on public.settings for select using (public.is_approved());
drop policy if exists "manager add settings" on public.settings;
create policy "manager add settings" on public.settings for insert with check (public.is_manager());
drop policy if exists "manager update settings" on public.settings;
create policy "manager update settings" on public.settings for update using (public.is_manager()) with check (public.is_manager());

-- 10. How often the paid AI helper is used, so a limit can be kept. Server only.
create table if not exists public.ai_usage (
  id bigint generated always as identity primary key,
  who uuid,
  kind text not null,
  at timestamptz not null default now()
);
create index if not exists ai_usage_idx on public.ai_usage (who, at);
alter table public.ai_usage enable row level security;

-- 11. A private place for the weekly backups. Only the server can open it.
do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public) values ('backups', 'backups', false) on conflict (id) do nothing;
  end if;
end $$;
