-- Corrige recherche, login par nom, création de discussion et realtime.
-- À exécuter entièrement dans l'éditeur SQL Supabase.

alter table public.users add column if not exists avatar_url text;

-- Remplit les emails manquants depuis Auth (sinon login par nom échoue)
update public.users u
set email = a.email
from auth.users a
where u.id = a.id
  and a.email is not null
  and (u.email is null or btrim(u.email) = '');

-- Si la table profiles existe encore (ancienne messagerie), aligne les ids
do $$
begin
  if to_regclass('public.profiles') is null then
    return;
  end if;
  begin
    insert into public.profiles (id, name)
    select u.id, coalesce(nullif(btrim(u.username), ''), split_part(coalesce(u.email, ''), '@', 1), 'user')
    from public.users u
    on conflict (id) do nothing;
  exception when others then
    raise notice 'Sync profiles ignorée: %', SQLERRM;
  end;
end $$;

-- Les FK de conversations doivent pointer vers public.users
do $$
declare
  r record;
begin
  for r in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'conversations'
      and c.contype = 'f'
      and (
        c.conname ilike '%user1%'
        or c.conname ilike '%user2%'
        or pg_get_constraintdef(c.oid) ilike '%user1_id%'
        or pg_get_constraintdef(c.oid) ilike '%user2_id%'
      )
  loop
    execute format('alter table public.conversations drop constraint if exists %I', r.conname);
  end loop;

  begin
    alter table public.conversations
      add constraint conversations_user1_id_fkey
      foreign key (user1_id) references public.users(id);
  exception when duplicate_object then null;
  end;

  begin
    alter table public.conversations
      add constraint conversations_user2_id_fkey
      foreign key (user2_id) references public.users(id);
  exception when duplicate_object then null;
  end;
end $$;

-- Lecture des comptes pour la recherche (utilisateurs connectés)
drop policy if exists "users_select_directory" on public.users;
create policy "users_select_directory" on public.users
  for select to authenticated using (true);

-- Conversations : un participant peut lire / créer
alter table public.conversations enable row level security;

drop policy if exists "conversations_select_participant" on public.conversations;
create policy "conversations_select_participant" on public.conversations
  for select to authenticated
  using (auth.uid() = user1_id or auth.uid() = user2_id);

drop policy if exists "conversations_insert_participant" on public.conversations;
create policy "conversations_insert_participant" on public.conversations
  for insert to authenticated
  with check (auth.uid() = user1_id or auth.uid() = user2_id);

drop policy if exists "conversations_update_participant" on public.conversations;
create policy "conversations_update_participant" on public.conversations
  for update to authenticated
  using (auth.uid() = user1_id or auth.uid() = user2_id)
  with check (auth.uid() = user1_id or auth.uid() = user2_id);

-- Messages : lecture / écriture pour les participants de la conversation
alter table public.messages enable row level security;

drop policy if exists "messages_select_participant" on public.messages;
create policy "messages_select_participant" on public.messages
  for select to authenticated
  using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (c.user1_id = auth.uid() or c.user2_id = auth.uid())
    )
  );

drop policy if exists "messages_insert_participant" on public.messages;
create policy "messages_insert_participant" on public.messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (c.user1_id = auth.uid() or c.user2_id = auth.uid())
    )
  );

drop policy if exists "messages_update_participant" on public.messages;
create policy "messages_update_participant" on public.messages
  for update to authenticated
  using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (c.user1_id = auth.uid() or c.user2_id = auth.uid())
    )
  );

-- Création / récupération d'une discussion 1-1
create or replace function public.get_or_create_conversation(other_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  existing uuid;
  first_id uuid;
  second_id uuid;
begin
  if me is null then
    raise exception 'not authenticated';
  end if;
  if other_user_id is null or other_user_id = me then
    raise exception 'invalid user';
  end if;
  if not exists (select 1 from public.users where id = me) then
    insert into public.users (id, email, username, role, created_at)
    select a.id, a.email,
      coalesce(a.raw_user_meta_data->>'username', split_part(coalesce(a.email, ''), '@', 1)),
      'simple_user', now()
    from auth.users a
    where a.id = me
    on conflict (id) do update
      set email = excluded.email;
  end if;

  if not exists (select 1 from public.users where id = other_user_id) then
    raise exception 'user not found';
  end if;

  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'profiles'
  ) then
    begin
      insert into public.profiles (id, name)
      select u.id, coalesce(nullif(btrim(u.username), ''), split_part(coalesce(u.email, ''), '@', 1), 'user')
      from public.users u
      where u.id in (me, other_user_id)
      on conflict (id) do nothing;
    exception when others then
      null;
    end;
  end if;

  -- ignore RLS pendant la recherche / insertion (fonction de confiance)
  perform set_config('row_security', 'off', true);

  select c.id into existing
  from public.conversations c
  where (c.user1_id = me and c.user2_id = other_user_id)
     or (c.user1_id = other_user_id and c.user2_id = me)
  limit 1;

  if existing is not null then
    return existing;
  end if;

  if me < other_user_id then
    first_id := me;
    second_id := other_user_id;
  else
    first_id := other_user_id;
    second_id := me;
  end if;

  insert into public.conversations (user1_id, user2_id)
  values (first_id, second_id)
  returning id into existing;

  return existing;
exception
  when unique_violation then
    select c.id into existing
    from public.conversations c
    where (c.user1_id = me and c.user2_id = other_user_id)
       or (c.user1_id = other_user_id and c.user2_id = me)
    limit 1;
    if existing is null then
      raise;
    end if;
    return existing;
end;
$$;

revoke all on function public.get_or_create_conversation(uuid) from public;
grant execute on function public.get_or_create_conversation(uuid) to authenticated;

-- Recherche insensible à la casse
create or replace function public.search_users(p_query text)
returns table (id uuid, username text, email text)
language sql
volatile
security definer
set search_path = public
as $$
  select u.id, u.username, u.email
  from public.users u
  where auth.uid() is not null
    and u.id is distinct from auth.uid()
    and btrim(coalesce(p_query, '')) <> ''
    and (
      strpos(lower(coalesce(u.username, '')), lower(btrim(p_query))) > 0
      or strpos(lower(coalesce(u.email, '')), lower(btrim(p_query))) > 0
    )
  order by
    case
      when lower(coalesce(u.username, '')) = lower(btrim(p_query)) then 0
      when lower(coalesce(u.username, '')) like lower(btrim(p_query)) || '%' then 1
      else 2
    end,
    u.username
  limit 12;
$$;

revoke all on function public.search_users(text) from public;
grant execute on function public.search_users(text) to authenticated;

-- Login : email ou nom d'utilisateur -> email Auth (accessible sans être connecté)
create or replace function public.email_for_login(identifier text)
returns text
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  needle text := lower(btrim(coalesce(identifier, '')));
  found text;
begin
  if needle = '' then
    return null;
  end if;

  perform set_config('row_security', 'off', true);

  -- 1) match username / email dans public.users
  select coalesce(nullif(btrim(u.email), ''), a.email) into found
  from public.users u
  left join auth.users a on a.id = u.id
  where lower(coalesce(u.username, '')) = needle
     or lower(coalesce(u.email, '')) = needle
  limit 1;

  if found is not null then
    return found;
  end if;

  -- 2) match username dans les métadonnées Auth
  select a.email into found
  from auth.users a
  where lower(coalesce(a.raw_user_meta_data->>'username', '')) = needle
     or lower(coalesce(a.email, '')) = needle
  limit 1;

  return found;
end;
$$;

revoke all on function public.email_for_login(text) from public;
grant execute on function public.email_for_login(text) to anon, authenticated;

create or replace function public.username_taken(candidate text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  needle text := lower(btrim(coalesce(candidate, '')));
  taken boolean;
begin
  if needle = '' then
    return false;
  end if;
  perform set_config('row_security', 'off', true);
  select exists (
    select 1 from public.users where lower(coalesce(username, '')) = needle
  ) into taken;
  return taken;
end;
$$;

revoke all on function public.username_taken(text) from public;
grant execute on function public.username_taken(text) to anon, authenticated;

do $$
begin
  create unique index users_username_lower_idx on public.users (lower(username));
exception
  when duplicate_table then null;
  when unique_violation then
    raise notice 'Index unique ignoré : des noms existent déjà en double.';
end $$;

-- Realtime : publier les tables nécessaires
do $$
begin
  begin
    alter publication supabase_realtime add table public.conversations;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.messages;
  exception when duplicate_object then null;
  end;
end $$;

notify pgrst, 'reload schema';
