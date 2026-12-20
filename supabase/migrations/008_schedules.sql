-- Schedules and their subjects, for sync.
--
-- Run this once in the SQL editor of the Supabase project, after 001 to 007. It is safe to run
-- again: it only creates what is missing and replaces policies, triggers and functions.
--
-- Rules it sets up:
--   * A schedule and a subject are rows owned by one user like every other row (RLS).
--   * A subject says which schedule it belongs to (schedule_id). There is no foreign key on
--     purpose: the two kinds of row can arrive in any order, and a subject that arrives before its
--     schedule must not be refused.
--   * A subject can be on several days of the week (days: 1 is Monday and 7 is Sunday). Its hours
--     come as a pair (start and end, in minutes since midnight) or not at all.
--   * Deleting a schedule or a subject keeps the row with deleted_at set, so the other devices
--     learn it.
--   * Neither has versions to fight about: a name, some days and a few hours are cheap to set
--     again. The most recent change wins, as for tags and pins.
--   * Devices that do not know about schedules (an older app) never touch these tables, so
--     nothing changes for them.

create table if not exists public.schedules (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint,
  revision integer not null default 1,
  change_seq bigint not null default 0,
  device_id text,
  device_name text
);

create table if not exists public.schedule_subjects (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  schedule_id uuid not null,
  name text not null,
  days smallint[] not null,
  kind text,
  modality text,
  start_minutes integer,
  end_minutes integer,
  room text not null default '',
  teacher text not null default '',
  color text not null,
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint,
  revision integer not null default 1,
  change_seq bigint not null default 0,
  device_id text,
  device_name text,
  constraint schedule_subjects_days_check
    check (cardinality(days) between 1 and 7 and days <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]),
  constraint schedule_subjects_kind_check check (kind is null or kind in ('class', 'lab')),
  constraint schedule_subjects_modality_check
    check (modality is null or modality in ('in-person', 'virtual')),
  constraint schedule_subjects_time_check check (
    (start_minutes is null and end_minutes is null)
    or (
      start_minutes is not null and end_minutes is not null
      and start_minutes >= 0 and start_minutes < 1440
      and end_minutes > start_minutes and end_minutes <= 1440
    )
  ),
  constraint schedule_subjects_color_check check (color ~ '^#[0-9a-fA-F]{6}$')
);

create index if not exists schedules_user_change_idx on public.schedules (user_id, change_seq);
create index if not exists schedule_subjects_user_change_idx
  on public.schedule_subjects (user_id, change_seq);

-- The revision and the place in the order of changes (the function is made in 001).
drop trigger if exists schedules_sync_touch on public.schedules;
create trigger schedules_sync_touch
  before insert or update on public.schedules
  for each row execute function public.sync_touch_row();

drop trigger if exists schedule_subjects_sync_touch on public.schedule_subjects;
create trigger schedule_subjects_sync_touch
  before insert or update on public.schedule_subjects
  for each row execute function public.sync_touch_row();

alter table public.schedules enable row level security;
alter table public.schedule_subjects enable row level security;

drop policy if exists "schedules: own rows" on public.schedules;
create policy "schedules: own rows" on public.schedules
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "schedule_subjects: own rows" on public.schedule_subjects;
create policy "schedule_subjects: own rows" on public.schedule_subjects
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.schedules from anon;
revoke all on public.schedule_subjects from anon;
grant select, insert, update, delete on public.schedules to authenticated;
grant select, insert, update, delete on public.schedule_subjects to authenticated;

-- Sends a schedule. It never conflicts: a schedule that is new is written as it is, and one that
-- exists is only changed by a change that is more recent than the one the server has. The answer
-- is the schedule as it is on the server after the call, so the device follows it.
create or replace function public.sync_push_schedule(p_row jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  found_row public.schedules;
  saved public.schedules;
begin
  select * into found_row from public.schedules where id = (p_row ->> 'id')::uuid for update;

  if not found then
    insert into public.schedules (
      id, name, created_at, updated_at, deleted_at, device_id, device_name
    ) values (
      (p_row ->> 'id')::uuid,
      p_row ->> 'name',
      (p_row ->> 'created_at')::bigint,
      (p_row ->> 'updated_at')::bigint,
      (p_row ->> 'deleted_at')::bigint,
      p_row ->> 'device_id',
      p_row ->> 'device_name'
    )
    returning * into saved;
    return jsonb_build_object('row', to_jsonb(saved));
  end if;

  if (p_row ->> 'updated_at')::bigint > found_row.updated_at then
    update public.schedules set
      name = p_row ->> 'name',
      updated_at = (p_row ->> 'updated_at')::bigint,
      deleted_at = (p_row ->> 'deleted_at')::bigint,
      device_id = p_row ->> 'device_id',
      device_name = p_row ->> 'device_name'
    where id = found_row.id
    returning * into saved;
    return jsonb_build_object('row', to_jsonb(saved));
  end if;

  return jsonb_build_object('row', to_jsonb(found_row));
end;
$$;

-- Sends a subject, with the same rule as a schedule.
create or replace function public.sync_push_schedule_subject(p_row jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  found_row public.schedule_subjects;
  saved public.schedule_subjects;
  day_list smallint[];
begin
  -- The days keep the order they came in.
  day_list := array(
    select v::smallint
    from jsonb_array_elements_text(p_row -> 'days') with ordinality as t (v, n)
    order by n
  );

  select * into found_row
  from public.schedule_subjects where id = (p_row ->> 'id')::uuid for update;

  if not found then
    insert into public.schedule_subjects (
      id, schedule_id, name, days, kind, modality, start_minutes, end_minutes, room, teacher,
      color, created_at, updated_at, deleted_at, device_id, device_name
    ) values (
      (p_row ->> 'id')::uuid,
      (p_row ->> 'schedule_id')::uuid,
      p_row ->> 'name',
      day_list,
      p_row ->> 'kind',
      p_row ->> 'modality',
      (p_row ->> 'start_minutes')::integer,
      (p_row ->> 'end_minutes')::integer,
      coalesce(p_row ->> 'room', ''),
      coalesce(p_row ->> 'teacher', ''),
      p_row ->> 'color',
      (p_row ->> 'created_at')::bigint,
      (p_row ->> 'updated_at')::bigint,
      (p_row ->> 'deleted_at')::bigint,
      p_row ->> 'device_id',
      p_row ->> 'device_name'
    )
    returning * into saved;
    return jsonb_build_object('row', to_jsonb(saved));
  end if;

  if (p_row ->> 'updated_at')::bigint > found_row.updated_at then
    update public.schedule_subjects set
      schedule_id = (p_row ->> 'schedule_id')::uuid,
      name = p_row ->> 'name',
      days = day_list,
      kind = p_row ->> 'kind',
      modality = p_row ->> 'modality',
      start_minutes = (p_row ->> 'start_minutes')::integer,
      end_minutes = (p_row ->> 'end_minutes')::integer,
      room = coalesce(p_row ->> 'room', ''),
      teacher = coalesce(p_row ->> 'teacher', ''),
      color = p_row ->> 'color',
      updated_at = (p_row ->> 'updated_at')::bigint,
      deleted_at = (p_row ->> 'deleted_at')::bigint,
      device_id = p_row ->> 'device_id',
      device_name = p_row ->> 'device_name'
    where id = found_row.id
    returning * into saved;
    return jsonb_build_object('row', to_jsonb(saved));
  end if;

  return jsonb_build_object('row', to_jsonb(found_row));
end;
$$;

revoke all on function public.sync_push_schedule(jsonb) from public, anon;
grant execute on function public.sync_push_schedule(jsonb) to authenticated;
revoke all on function public.sync_push_schedule_subject(jsonb) from public, anon;
grant execute on function public.sync_push_schedule_subject(jsonb) to authenticated;

-- Lets the apps hear about changes right away (see 004). A table that is already in the
-- publication is left as it is.
do $$
declare
  t text;
begin
  foreach t in array array['schedules', 'schedule_subjects'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;
