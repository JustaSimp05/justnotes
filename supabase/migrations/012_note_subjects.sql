-- The subject of each note, for sync.
--
-- Run this once in the SQL editor of the Supabase project, after 001 to 011. It is safe to run
-- again: it only creates what is missing and replaces policies, triggers and functions.
--
--   * A link is a row of its own, owned by one user (RLS). Its id is the id of the note. Putting a
--     note in a subject never changes the note row.
--   * A link that is taken off stays as a row with deleted_at set, so the other devices learn it.
--   * The most recent change wins, as for pins. Older apps never touch this table.

create table if not exists public.note_subjects (
  -- The id of the note.
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid not null,
  updated_at bigint not null,
  deleted_at bigint,
  revision integer not null default 1,
  change_seq bigint not null default 0,
  device_id text,
  device_name text
);

create index if not exists note_subjects_user_change_idx on public.note_subjects (user_id, change_seq);

-- The revision and the place in the order of changes (the function is made in 001).
drop trigger if exists note_subjects_sync_touch on public.note_subjects;
create trigger note_subjects_sync_touch
  before insert or update on public.note_subjects
  for each row execute function public.sync_touch_row();

alter table public.note_subjects enable row level security;

drop policy if exists "note_subjects: own rows" on public.note_subjects;
create policy "note_subjects: own rows" on public.note_subjects
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.note_subjects from anon;
grant select, insert, update, delete on public.note_subjects to authenticated;

-- Sends a link. It never conflicts: a new one is written as it is, and one that exists is only
-- changed by a change that is more recent than the one the server has. The answer is the link as
-- it is on the server after the call, so the device follows it.
create or replace function public.sync_push_note_subject(p_row jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  found_row public.note_subjects;
  saved public.note_subjects;
begin
  select * into found_row from public.note_subjects where id = (p_row ->> 'id')::uuid for update;

  if not found then
    insert into public.note_subjects (
      id, subject_id, updated_at, deleted_at, device_id, device_name
    ) values (
      (p_row ->> 'id')::uuid,
      (p_row ->> 'subject_id')::uuid,
      (p_row ->> 'updated_at')::bigint,
      (p_row ->> 'deleted_at')::bigint,
      p_row ->> 'device_id',
      p_row ->> 'device_name'
    )
    returning * into saved;
    return jsonb_build_object('row', to_jsonb(saved));
  end if;

  if (p_row ->> 'updated_at')::bigint > found_row.updated_at then
    update public.note_subjects set
      subject_id = (p_row ->> 'subject_id')::uuid,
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

revoke all on function public.sync_push_note_subject(jsonb) from public, anon;
grant execute on function public.sync_push_note_subject(jsonb) to authenticated;

-- Lets the apps hear right away about changes (see 009).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'note_subjects'
  ) then
    alter publication supabase_realtime add table public.note_subjects;
  end if;
end;
$$;
