-- Run once in the Supabase SQL editor.
create table if not exists public.trips (
  id          text primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  title       text not null default 'New trip',
  messages    jsonb not null default '[]'::jsonb,
  updated_at  timestamptz not null default now()
);

create index if not exists trips_user_updated_idx on public.trips (user_id, updated_at desc);

-- The backend uses the service-role key (bypasses RLS) and always filters by user_id.
-- RLS stays on so the public anon key can never read other people's trips.
alter table public.trips enable row level security;

create policy "own trips" on public.trips
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
