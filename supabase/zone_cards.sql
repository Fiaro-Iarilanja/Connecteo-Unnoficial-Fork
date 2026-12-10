-- Cache des actualités et de la météo d'une zone.
-- À exécuter une fois dans l'éditeur SQL Supabase.

create table if not exists public.zone_cards (
  id text primary key,
  kind text not null check (kind in ('news', 'weather')),
  zone_name text not null,
  latitude double precision not null,
  longitude double precision not null,
  title text not null,
  body text not null,
  image_url text,
  tag text not null,
  published_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.zone_cards enable row level security;

grant select, insert, update, delete on public.zone_cards to anon, authenticated;

drop policy if exists "zone_cards_select" on public.zone_cards;
create policy "zone_cards_select" on public.zone_cards
  for select to anon, authenticated using (true);

drop policy if exists "zone_cards_insert" on public.zone_cards;
create policy "zone_cards_insert" on public.zone_cards
  for insert to anon, authenticated with check (true);

drop policy if exists "zone_cards_update" on public.zone_cards;
create policy "zone_cards_update" on public.zone_cards
  for update to anon, authenticated using (true) with check (true);

drop policy if exists "zone_cards_delete" on public.zone_cards;
create policy "zone_cards_delete" on public.zone_cards
  for delete to anon, authenticated using (true);
