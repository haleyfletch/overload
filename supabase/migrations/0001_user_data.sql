-- Overload: per-user data store.
-- Run once in the Supabase dashboard (SQL Editor -> New query -> paste -> Run).
--
-- Each row is one record the app stores (settings, prefs, templates, custom exercises,
-- one row per workout, the in-progress workout). Values are JSON, so they can be queried later.
-- Row-level security means a signed-in user can only ever see or change their own rows.

create table if not exists public.user_data (
  owner_id   uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  key        text        not null,
  value      jsonb       not null,
  updated_at timestamptz not null default now(),
  primary key (owner_id, key)
);

alter table public.user_data enable row level security;

drop policy if exists "read own data"   on public.user_data;
drop policy if exists "insert own data" on public.user_data;
drop policy if exists "update own data" on public.user_data;
drop policy if exists "delete own data" on public.user_data;

create policy "read own data"   on public.user_data for select using (owner_id = auth.uid());
create policy "insert own data" on public.user_data for insert with check (owner_id = auth.uid());
create policy "update own data" on public.user_data for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "delete own data" on public.user_data for delete using (owner_id = auth.uid());
