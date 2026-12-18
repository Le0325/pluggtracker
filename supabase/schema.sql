-- Pluggtracker – Supabase-schema (tabeller, säkerhetsregler och gruppfunktioner)
-- Klistra in hela filen i Supabase -> SQL Editor -> New query -> Run.

create extension if not exists pgcrypto;

-- 1. Profiler (visningsnamn + integritetsval)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Student',
  share_courses boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 2. Privat tracker-tillstånd (kurser, pågående vecka, inställningar)
create table if not exists public.tracker_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

-- 3. Privata arkiverade veckor
create table if not exists public.tracker_weeks (
  user_id uuid not null references auth.users(id) on delete cascade,
  week_id text not null,
  ended_at bigint not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, week_id)
);

create index if not exists idx_tracker_weeks_user_end
  on public.tracker_weeks (user_id, ended_at);

-- 4. Delad veckosammanfattning + live-timer för plugggrupper
create table if not exists public.tracker_summary (
  user_id uuid primary key references auth.users(id) on delete cascade,
  week_key text not null,
  week_label integer not null,
  goal_ms bigint not null default 144000000,
  base_week_ms bigint not null default 0,
  base_today_ms bigint not null default 0,
  today_key text not null,
  running_since bigint,
  running_course text,
  running_color integer,
  courses jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- 5. Plugggrupper och medlemmar
create table if not exists public.study_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 60),
  invite_code text not null unique,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id uuid not null references public.study_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create index if not exists idx_group_members_user
  on public.group_members (user_id);

-- Hjälpfunktioner (security definer så RLS aldrig blir rekursiv)
create or replace function public.is_group_member(p_group_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.group_members gm
    where gm.group_id = p_group_id and gm.user_id = auth.uid()
  );
$$;

create or replace function public.shares_group_with(p_other_user uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select auth.uid() = p_other_user or exists (
    select 1
    from public.group_members a
    join public.group_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = p_other_user
  );
$$;

-- Skapa en plugggrupp med slumpad kort inbjudningskod (t.ex. AB3K9P)
create or replace function public.create_study_group(p_name text)
returns table (id uuid, name text, invite_code text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean text := trim(coalesce(p_name, ''));
  v_code text;
  v_id uuid;
  v_chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  i int;
begin
  if v_uid is null then
    raise exception 'Inte inloggad';
  end if;
  if char_length(v_clean) < 1 or char_length(v_clean) > 60 then
    raise exception 'Gruppnamnet måste vara 1–60 tecken';
  end if;

  loop
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
    end loop;
    exit when not exists (select 1 from public.study_groups g where g.invite_code = v_code);
  end loop;

  insert into public.study_groups (name, invite_code, created_by)
  values (v_clean, v_code, v_uid)
  returning study_groups.id into v_id;

  insert into public.group_members (group_id, user_id)
  values (v_id, v_uid)
  on conflict do nothing;

  return query select v_id, v_clean, v_code;
end;
$$;

-- Gå med i en plugggrupp via inbjudningskod
create or replace function public.join_group_by_code(p_code text)
returns table (id uuid, name text, invite_code text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  v_group public.study_groups%rowtype;
begin
  if v_uid is null then
    raise exception 'Inte inloggad';
  end if;

  select * into v_group
  from public.study_groups g
  where g.invite_code = v_code;

  if not found then
    raise exception 'Hittade ingen grupp med den koden';
  end if;

  insert into public.group_members (group_id, user_id)
  values (v_group.id, v_uid)
  on conflict do nothing;

  return query select v_group.id, v_group.name, v_group.invite_code;
end;
$$;

-- Lämna en grupp (raderar gruppen om ingen är kvar)
create or replace function public.leave_study_group(p_group_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Inte inloggad';
  end if;

  delete from public.group_members
  where group_id = p_group_id and user_id = v_uid;

  if not exists (select 1 from public.group_members where group_id = p_group_id) then
    delete from public.study_groups where id = p_group_id;
  end if;
end;
$$;

-- Trigger: skapa profil automatiskt vid ny användare
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Student'
  );
  insert into public.profiles (id, display_name)
  values (new.id, left(v_name, 40))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.tracker_state enable row level security;
alter table public.tracker_weeks enable row level security;
alter table public.tracker_summary enable row level security;
alter table public.study_groups enable row level security;
alter table public.group_members enable row level security;

-- Profiles: läs dig själv + gruppkompisar, ändra bara dig själv
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select using (public.shares_group_with(id));

drop policy if exists "profiles_insert" on public.profiles;
create policy "profiles_insert" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "profiles_update" on public.profiles;
create policy "profiles_update" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Tracker state & weeks: helt privata
drop policy if exists "state_own" on public.tracker_state;
create policy "state_own" on public.tracker_state
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "weeks_own" on public.tracker_weeks;
create policy "weeks_own" on public.tracker_weeks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Tracker summary: läs dig själv + gruppkompisar, skriv bara din egen
drop policy if exists "summary_select" on public.tracker_summary;
create policy "summary_select" on public.tracker_summary
  for select using (public.shares_group_with(user_id));

drop policy if exists "summary_insert" on public.tracker_summary;
create policy "summary_insert" on public.tracker_summary
  for insert with check (auth.uid() = user_id);

drop policy if exists "summary_update" on public.tracker_summary;
create policy "summary_update" on public.tracker_summary
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Study groups & members: bara medlemmar kan se gruppen och dess medlemmar
drop policy if exists "groups_select" on public.study_groups;
create policy "groups_select" on public.study_groups
  for select using (public.is_group_member(id));

drop policy if exists "members_select" on public.group_members;
create policy "members_select" on public.group_members
  for select using (public.is_group_member(group_id));

-- Rättigheter för inloggade användare (krävs utöver RLS i nya Supabase-projekt)
grant usage on schema public to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.tracker_state to authenticated;
grant select, insert, update, delete on public.tracker_weeks to authenticated;
grant select, insert, update on public.tracker_summary to authenticated;
grant select on public.study_groups to authenticated;
grant select on public.group_members to authenticated;
grant execute on function public.create_study_group(text) to authenticated;
grant execute on function public.join_group_by_code(text) to authenticated;
grant execute on function public.leave_study_group(uuid) to authenticated;
grant execute on function public.is_group_member(uuid) to authenticated;
grant execute on function public.shares_group_with(uuid) to authenticated;

-- Realtime för live-timers och gruppuppdateringar
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tracker_summary'
  ) then
    alter publication supabase_realtime add table public.tracker_summary;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'group_members'
  ) then
    alter publication supabase_realtime add table public.group_members;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'profiles'
  ) then
    alter publication supabase_realtime add table public.profiles;
  end if;
end $$;
