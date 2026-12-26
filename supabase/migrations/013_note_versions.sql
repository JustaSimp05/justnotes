-- The history of the notes, for sync.
--
-- Run this once in the SQL editor of the Supabase project, after 001 to 012. It is safe to run
-- again: it only creates what is missing and replaces policies, triggers and functions.
--
--   * A version is how a note was at some moment. It is written once and never changed.
--   * Each note keeps its 20 newest versions. The rest are deleted here and on the devices.
--   * The versions of a note deleted for good are deleted with it.
--   * No note, folder or other table is touched. Older apps never see this table.

create table if not exists public.note_versions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  note_id uuid not null,
  title text not null default '',
  content text not null default '',
  saved_at bigint not null,
  created_at bigint not null,
  revision integer not null default 1,
  change_seq bigint not null default 0,
  device_id text,
  device_name text
);

create index if not exists note_versions_user_change_idx on public.note_versions (user_id, change_seq);
create index if not exists note_versions_note_idx on public.note_versions (user_id, note_id, created_at);

-- The revision and the place in the order of changes (the function is made in 001).
drop trigger if exists note_versions_sync_touch on public.note_versions;
create trigger note_versions_sync_touch
  before insert or update on public.note_versions
  for each row execute function public.sync_touch_row();

alter table public.note_versions enable row level security;

drop policy if exists "note_versions: own rows" on public.note_versions;
create policy "note_versions: own rows" on public.note_versions
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.note_versions from anon;
grant select, insert, update, delete on public.note_versions to authenticated;

-- Sends a version. Sending it twice changes nothing. A version of a note that was deleted for good
-- is not kept.
create or replace function public.sync_push_note_version(p_row jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_note uuid := (p_row ->> 'note_id')::uuid;
begin
  if exists (select 1 from public.purged_notes where id = v_note) then
    return jsonb_build_object('status', 'purged');
  end if;

  insert into public.note_versions (
    id, note_id, title, content, saved_at, created_at, device_id, device_name
  ) values (
    (p_row ->> 'id')::uuid,
    v_note,
    p_row ->> 'title',
    p_row ->> 'content',
    (p_row ->> 'saved_at')::bigint,
    (p_row ->> 'created_at')::bigint,
    p_row ->> 'device_id',
    p_row ->> 'device_name'
  )
  on conflict (id) do nothing;

  delete from public.note_versions
  where id in (
    select id from public.note_versions
    where user_id = (select auth.uid()) and note_id = v_note
    order by created_at desc, saved_at desc
    offset 20
  );

  return jsonb_build_object('status', 'saved');
end;
$$;

revoke all on function public.sync_push_note_version(jsonb) from public, anon;
grant execute on function public.sync_push_note_version(jsonb) to authenticated;

-- Deleting a note for good (see 005) takes its history with it.
create or replace function public.sync_drop_purged_versions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.note_versions where note_id = new.id and user_id = new.user_id;
  return new;
end;
$$;

revoke all on function public.sync_drop_purged_versions() from public, anon, authenticated;

drop trigger if exists purged_notes_drop_versions on public.purged_notes;
create trigger purged_notes_drop_versions
  after insert on public.purged_notes
  for each row execute function public.sync_drop_purged_versions();

-- Lets the apps hear right away about changes (see 009).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'note_versions'
  ) then
    alter publication supabase_realtime add table public.note_versions;
  end if;
end;
$$;
