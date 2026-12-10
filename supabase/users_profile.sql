-- Lie public.users à Supabase Auth.
-- La table users existe déjà (id, created_at, email, username, role).

alter table public.users add column if not exists avatar_url text;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  chosen text := btrim(coalesce(new.raw_user_meta_data->>'username', split_part(coalesce(new.email, ''), '@', 1)));
begin
  if chosen <> '' and exists (
    select 1 from public.users where lower(username) = lower(chosen)
  ) then
    raise exception 'username_taken';
  end if;

  insert into public.users (id, email, username, role, created_at)
  values (
    new.id,
    new.email,
    nullif(chosen, ''),
    'simple_user',
    now()
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

do $$
begin
  create unique index users_username_lower_idx on public.users (lower(username));
exception
  when duplicate_table then null;
  when unique_violation then
    raise notice 'Index unique ignoré : des noms existent déjà en double.';
end $$;

alter table public.users enable row level security;

drop policy if exists "users_select_own" on public.users;
create policy "users_select_own" on public.users
  for select to authenticated using (auth.uid() = id);

drop policy if exists "users_select_directory" on public.users;
create policy "users_select_directory" on public.users
  for select to authenticated using (true);

drop policy if exists "users_insert_own" on public.users;
create policy "users_insert_own" on public.users
  for insert to authenticated with check (auth.uid() = id);

drop policy if exists "users_update_own" on public.users;
create policy "users_update_own" on public.users
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
