-- Files attached to the notes, for sync.
--
-- Run this once in the SQL editor of the Supabase project, after 001 to 013. It is safe to run
-- again: it only creates what is missing and replaces policies, triggers and functions.
--
--   * The file goes to a private bucket, in a folder named after the user, at most 10 MB.
--   * A table keeps the data of each file (note, name, size, dates, removed or not). The only thing
--     that changes is whether it is removed, and the most recent change wins.
--   * Deleting a note for good takes its files with it: the app removes them from the bucket.
--   * No note, folder or other table is touched. Older apps never see this.

create table if not exists public.attachments (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  note_id uuid not null,
  name text not null,
  mime_type text not null,
  size integer not null,
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint,
  revision integer not null default 1,
  change_seq bigint not null default 0,
  device_id text,
  device_name text
);

create index if not exists attachments_user_change_idx on public.attachments (user_id, change_seq);

-- The revision and the place in the order of changes (the function is made in 001).
drop trigger if exists attachments_sync_touch on public.attachments;
create trigger attachments_sync_touch
  before insert or update on public.attachments
  for each row execute function public.sync_touch_row();

alter table public.attachments enable row level security;

drop policy if exists "attachments: own rows" on public.attachments;
create policy "attachments: own rows" on public.attachments
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.attachments from anon;
grant select, insert, update, delete on public.attachments to authenticated;

-- The files of notes deleted for good, waiting to be removed from the bucket.
create table if not exists public.purged_attachments (
  attachment_id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade
);

alter table public.purged_attachments enable row level security;

drop policy if exists "purged_attachments: read own" on public.purged_attachments;
create policy "purged_attachments: read own" on public.purged_attachments
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "purged_attachments: clear own" on public.purged_attachments;
create policy "purged_attachments: clear own" on public.purged_attachments
  for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.purged_attachments from anon, authenticated;
grant select, delete on public.purged_attachments to authenticated;

-- Sends the data of a file. For one that already exists only "removed or not" can change, and only
-- when the new change is more recent. A file of a note deleted for good is not kept.
create or replace function public.sync_push_attachment(p_row jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  found_row public.attachments;
  saved public.attachments;
begin
  if exists (select 1 from public.purged_notes where id = (p_row ->> 'note_id')::uuid) then
    return jsonb_build_object('purged', true);
  end if;

  select * into found_row from public.attachments where id = (p_row ->> 'id')::uuid for update;

  if not found then
    insert into public.attachments (
      id, note_id, name, mime_type, size,
      created_at, updated_at, deleted_at, device_id, device_name
    ) values (
      (p_row ->> 'id')::uuid,
      (p_row ->> 'note_id')::uuid,
      p_row ->> 'name',
      p_row ->> 'mime_type',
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
    update public.attachments set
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

revoke all on function public.sync_push_attachment(jsonb) from public, anon;
grant execute on function public.sync_push_attachment(jsonb) to authenticated;

-- Deleting a note for good (see 005) lists its files to be removed and forgets their data.
create or replace function public.sync_drop_purged_attachments()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.purged_attachments (attachment_id, user_id)
  select id, user_id from public.attachments where note_id = new.id and user_id = new.user_id
  on conflict (attachment_id) do nothing;

  delete from public.attachments where note_id = new.id and user_id = new.user_id;
  return new;
end;
$$;

revoke all on function public.sync_drop_purged_attachments() from public, anon, authenticated;

drop trigger if exists purged_notes_drop_attachments on public.purged_notes;
create trigger purged_notes_drop_attachments
  after insert on public.purged_notes
  for each row execute function public.sync_drop_purged_attachments();

-- The bucket for the files: private, one file at most 10 MB, of any kind.
insert into storage.buckets (id, name, public, file_size_limit)
values ('note-files', 'note-files', false, 10485760)
on conflict (id) do update set
  public = false,
  file_size_limit = 10485760;

drop policy if exists "note-files: read own" on storage.objects;
create policy "note-files: read own" on storage.objects
  for select to authenticated
  using (bucket_id = 'note-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "note-files: add own" on storage.objects;
create policy "note-files: add own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'note-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Used to remove the files of notes deleted for good, and when the account is deleted.
drop policy if exists "note-files: remove own" on storage.objects;
create policy "note-files: remove own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'note-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Lets the apps hear right away about changes (see 009).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'attachments'
  ) then
    alter publication supabase_realtime add table public.attachments;
  end if;
end;
$$;
