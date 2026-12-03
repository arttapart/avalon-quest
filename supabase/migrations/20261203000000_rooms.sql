-- Avalon Quest: authoritative room state (server only) + one redacted view per player (readable only by that player)
create table if not exists public.rooms (
  code    text primary key,
  data    jsonb not null,
  ver     integer not null default 1,
  touched timestamptz not null default now()
);
create table if not exists public.views (
  code text not null references public.rooms(code) on delete cascade,
  uid  uuid not null,
  ver  integer not null,
  view jsonb not null,
  primary key (code, uid)
);
create index if not exists views_uid on public.views(uid);
alter table public.rooms enable row level security;   -- no policies: only the Edge Function (service role) touches rooms
alter table public.views enable row level security;
drop policy if exists "read own view" on public.views;
create policy "read own view" on public.views for select to authenticated using (uid = auth.uid());
grant select on public.views to authenticated;
do $$ begin
  alter publication supabase_realtime add table public.views;
exception when duplicate_object then null; end $$;
