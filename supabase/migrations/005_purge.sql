-- Deleting notes for good, for sync.
--
-- Run this once in the SQL editor of the Supabase project, after 001 to 004. It is safe to run
-- again: it only creates what is missing and replaces policies, triggers and functions.
--
-- Rules it sets up:
--   * Only a note that is in the trash can be deleted for good. The device says when the user put
--     it there. If the server has a version of the note that is newer than that, and is not in the
--     trash (it was brought back or edited on another device meanwhile), nothing is deleted.
--   * Deleting a note for good removes its row and the data of all its pictures. What stays is a
--     mark with nothing but the id of the note and the time, so the other devices learn that the
--     note is gone and drop it, and so a device that was offline cannot bring it back by sending
--     an old copy.
--   * The files of the pictures are removed from the bucket by the app, through the Storage API
--     (deleting rows of storage.objects with SQL would leave the files behind). The ids of the
--     files to remove are kept in a list until the app has done it. A file can only be removed
--     while it is in that list, so the rule of 003 still holds for every other picture.

-- The notes that were deleted for good. Only the id and the time are kept.
create table if not exists public.purged_notes (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  purged_at bigint not null,
  change_seq bigint not null default 0,
  device_id text,
  device_name text
);

create index if not exists purged_notes_user_change_idx on public.purged_notes (user_id, change_seq);

-- The files of pictures whose note was deleted for good, waiting to be removed from the bucket.
create table if not exists public.purged_files (
  image_id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade
);

-- The place in the order of changes, like the other tables (the sequence is made in 001).
create or replace function public.sync_touch_purged()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.change_seq := nextval('public.sync_change_seq');
  return new;
end;
$$;

drop trigger if exists purged_notes_sync_touch on public.purged_notes;
create trigger purged_notes_sync_touch
  before insert on public.purged_notes
  for each row execute function public.sync_touch_purged();

alter table public.purged_notes enable row level security;
alter table public.purged_files enable row level security;

-- The apps can read their own marks and list. They cannot write them: only the function below can.
drop policy if exists "purged_notes: read own" on public.purged_notes;
create policy "purged_notes: read own" on public.purged_notes
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "purged_files: read own" on public.purged_files;
create policy "purged_files: read own" on public.purged_files
  for select to authenticated
  using (user_id = (select auth.uid()));

-- The app takes a file off the list once it has removed it from the bucket.
drop policy if exists "purged_files: clear own" on public.purged_files;
create policy "purged_files: clear own" on public.purged_files
  for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.purged_notes from anon, authenticated;
revoke all on public.purged_files from anon, authenticated;
grant select on public.purged_notes to authenticated;
grant select, delete on public.purged_files to authenticated;

-- Deletes a note that is in the trash for good. It runs with the rights of its owner, because the
-- apps cannot delete rows themselves, and it checks by itself that the note is the caller's.
-- p_deleted_at is when the user put the note in the trash; the server may still have the note as
-- it was before that (the move to the trash was not sent yet), and that is fine.
-- The answer is one of:
--   purged       the note and the data of its pictures are gone, and the mark was written (also
--                when the note was never on the server, or was already deleted for good)
--   not-deleted  the server has a version of the note that is not in the trash and is not older
--                than the moment it was deleted: nothing is deleted and the note is returned
drop function if exists public.sync_purge_note(uuid, bigint, text, text);

create or replace function public.sync_purge_note(
  p_id uuid,
  p_deleted_at bigint,
  p_purged_at bigint,
  p_device_id text,
  p_device_name text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  found_row public.notes;
begin
  if caller is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  select * into found_row from public.notes where id = p_id and user_id = caller for update;

  if found then
    if found_row.deleted_at is null and found_row.updated_at >= p_deleted_at then
      return jsonb_build_object('status', 'not-deleted', 'row', to_jsonb(found_row));
    end if;

    insert into public.purged_files (image_id, user_id)
    select id, caller from public.images where note_id = p_id and user_id = caller
    on conflict (image_id) do nothing;

    delete from public.images where note_id = p_id and user_id = caller;
    delete from public.notes where id = p_id and user_id = caller;
  end if;

  insert into public.purged_notes (id, user_id, purged_at, device_id, device_name)
  values (p_id, caller, p_purged_at, p_device_id, p_device_name)
  on conflict (id) do nothing;

  return jsonb_build_object('status', 'purged');
end;
$$;

revoke all on function public.sync_purge_note(uuid, bigint, bigint, text, text) from public, anon;
grant execute on function public.sync_purge_note(uuid, bigint, bigint, text, text) to authenticated;

-- A file of a picture can be removed from the bucket only while it is on the list of files to
-- remove. For every other file the rule of 003 holds: nobody deletes it.
drop policy if exists "note-images: remove purged" on storage.objects;
create policy "note-images: remove purged" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'note-images'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.purged_files f
      where f.user_id = (select auth.uid()) and f.image_id::text = storage.filename(name)
    )
  );

-- A note that was deleted for good is not written again, even by a device that still has it: the
-- answer is "purged" and the device drops its copy. Same function as in 002, plus that check.
create or replace function public.sync_push_note(p_row jsonb, p_base_revision integer)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  found_row public.notes;
  saved public.notes;
begin
  if exists (select 1 from public.purged_notes where id = (p_row ->> 'id')::uuid) then
    return jsonb_build_object('status', 'purged');
  end if;

  select * into found_row from public.notes where id = (p_row ->> 'id')::uuid for update;

  if not found then
    insert into public.notes (
      id, title, content, folder_id, created_at, updated_at, deleted_at, device_id, device_name
    ) values (
      (p_row ->> 'id')::uuid,
      p_row ->> 'title',
      p_row ->> 'content',
      (p_row ->> 'folder_id')::uuid,
      (p_row ->> 'created_at')::bigint,
      (p_row ->> 'updated_at')::bigint,
      (p_row ->> 'deleted_at')::bigint,
      p_row ->> 'device_id',
      p_row ->> 'device_name'
    )
    returning * into saved;
    return jsonb_build_object('status', 'saved', 'row', to_jsonb(saved));
  end if;

  if found_row.title is not distinct from p_row ->> 'title'
    and found_row.content is not distinct from p_row ->> 'content'
    and found_row.folder_id is not distinct from (p_row ->> 'folder_id')::uuid
    and found_row.created_at is not distinct from (p_row ->> 'created_at')::bigint
    and found_row.updated_at is not distinct from (p_row ->> 'updated_at')::bigint
    and found_row.deleted_at is not distinct from (p_row ->> 'deleted_at')::bigint
  then
    return jsonb_build_object('status', 'saved', 'row', to_jsonb(found_row));
  end if;

  if found_row.revision <> coalesce(p_base_revision, 0) then
    return jsonb_build_object('status', 'conflict', 'row', to_jsonb(found_row));
  end if;

  update public.notes set
    title = p_row ->> 'title',
    content = p_row ->> 'content',
    folder_id = (p_row ->> 'folder_id')::uuid,
    created_at = (p_row ->> 'created_at')::bigint,
    updated_at = (p_row ->> 'updated_at')::bigint,
    deleted_at = (p_row ->> 'deleted_at')::bigint,
    device_id = p_row ->> 'device_id',
    device_name = p_row ->> 'device_name'
  where id = found_row.id
  returning * into saved;
  return jsonb_build_object('status', 'saved', 'row', to_jsonb(saved));
end;
$$;

-- The same for the data of a picture of a note that was deleted for good. Same function as in 003,
-- plus that check.
create or replace function public.sync_push_image(p_row jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  found_row public.images;
  saved public.images;
begin
  if exists (select 1 from public.purged_notes where id = (p_row ->> 'note_id')::uuid) then
    return jsonb_build_object('purged', true);
  end if;

  select * into found_row from public.images where id = (p_row ->> 'id')::uuid for update;

  if not found then
    insert into public.images (
      id, note_id, mime_type, width, height, size,
      created_at, updated_at, deleted_at, device_id, device_name
    ) values (
      (p_row ->> 'id')::uuid,
      (p_row ->> 'note_id')::uuid,
      p_row ->> 'mime_type',
      (p_row ->> 'width')::integer,
      (p_row ->> 'height')::integer,
      (p_row ->> 'size')::integer,
      (p_row ->> 'created_at')::bigint,
      (p_row ->> 'updated_at')::bigint,
      (p_row ->> 'deleted_at')::bigint,
      p_row ->> 'device_id',
      p_row ->> 'device_name'
    )
    returning * into saved;
    return jsonb_build_object('row', to_jsonb(saved));
  end if;

  if (p_row ->> 'updated_at')::bigint > found_row.updated_at
    and found_row.deleted_at is distinct from (p_row ->> 'deleted_at')::bigint
  then
    update public.images set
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

-- The apps hear about new marks right away, like they do about the other tables (see 004).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'purged_notes'
  ) then
    alter publication supabase_realtime add table public.purged_notes;
  end if;
end;
$$;
