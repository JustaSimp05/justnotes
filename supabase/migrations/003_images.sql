-- Pictures of the notes, for sync.
--
-- Run this once in the SQL editor of the Supabase project, after 001 and 002. It is safe to run
-- again: it only creates what is missing and replaces policies, triggers and functions.
--
-- Rules it sets up:
--   * The picture file goes to a private bucket, in a folder named after the user. Nobody else can
--     read it, and nobody (not even the owner, from the app) can overwrite or delete a file: a
--     picture never changes, so there is nothing to overwrite.
--   * A table keeps the data of each picture (note, size, dates, deleted or not), with the same
--     revision and order of changes as notes and folders.
--   * The only thing that changes about a picture is whether it is deleted. If two devices
--     disagree, the most recent change wins. Nothing is lost: the file stays in the bucket, so a
--     picture marked as deleted can always be brought back.

create table if not exists public.images (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  note_id uuid not null,
  mime_type text not null,
  width integer not null,
  height integer not null,
  -- Size of the file in bytes.
  size integer not null,
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint,
  revision integer not null default 1,
  change_seq bigint not null default 0,
  device_id text,
  device_name text
);

create index if not exists images_user_change_idx on public.images (user_id, change_seq);

-- Same counting of revisions and order of changes as notes and folders (made in 001).
drop trigger if exists images_sync_touch on public.images;
create trigger images_sync_touch
  before insert or update on public.images
  for each row execute function public.sync_touch_row();

alter table public.images enable row level security;

drop policy if exists "images: own rows" on public.images;
create policy "images: own rows" on public.images
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.images from anon;
grant select, insert, update, delete on public.images to authenticated;

-- Sends the data of a picture. A new picture is written as it is. For one that already exists,
-- only "deleted or not" can change, and only when the new change is more recent. The row that is
-- on the server after the call is returned, so the device learns the winner.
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

revoke all on function public.sync_push_image(jsonb) from public, anon;
grant execute on function public.sync_push_image(jsonb) to authenticated;

-- The bucket for the files: private, one picture at most 10 MB, only pictures.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('note-images', 'note-images', false, 10485760, array['image/*'])
on conflict (id) do update set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = array['image/*'];

-- Files are named <user id>/<picture id>. A user can add and read the files of their own folder.
-- There is no policy to update or delete: files are never overwritten or deleted from the app.
drop policy if exists "note-images: read own" on storage.objects;
create policy "note-images: read own" on storage.objects
  for select to authenticated
  using (bucket_id = 'note-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "note-images: add own" on storage.objects;
create policy "note-images: add own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'note-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
