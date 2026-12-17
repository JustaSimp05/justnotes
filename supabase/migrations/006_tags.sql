-- Tags, for sync.
--
-- Run this once in the SQL editor of the Supabase project, after 001 to 005. It is safe to run
-- again: it only creates what is missing and replaces policies, triggers and functions.
--
-- Rules it sets up:
--   * A tag is a row with a name and a color, owned by one user like every other row (RLS).
--   * A note keeps the ids of its tags in a list (tag_ids).
--   * A device that does not know about tags yet (an older version of the app) sends notes
--     without that list. The server then keeps the tags the note already has, so an old device
--     can never wipe them by saving a note.
--   * A note that was changed on two devices is still kept in both versions, tags included.
--   * A tag has no versions to fight about: a name and a color are cheap to set again, and the
--     tag has no text of the user in it. The most recent change wins, as for the pictures.

create table if not exists public.tags (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  color text,
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint,
  revision integer not null default 1,
  change_seq bigint not null default 0,
  device_id text,
  device_name text
);

create index if not exists tags_user_change_idx on public.tags (user_id, change_seq);

alter table public.notes add column if not exists tag_ids uuid[] not null default '{}';

-- The revision and the place in the order of changes (the function is made in 001).
drop trigger if exists tags_sync_touch on public.tags;
create trigger tags_sync_touch
  before insert or update on public.tags
  for each row execute function public.sync_touch_row();

alter table public.tags enable row level security;

drop policy if exists "tags: own rows" on public.tags;
create policy "tags: own rows" on public.tags
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.tags from anon;
grant select, insert, update, delete on public.tags to authenticated;

-- The ids of the tags in a row that was sent, or an empty list when the row has none.
create or replace function public.sync_tag_ids(p_row jsonb)
returns uuid[]
language sql
immutable
set search_path = ''
as $$
  select case
    when jsonb_typeof(p_row -> 'tag_ids') = 'array'
      then coalesce(array(select jsonb_array_elements_text(p_row -> 'tag_ids')::uuid), '{}'::uuid[])
    else '{}'::uuid[]
  end;
$$;

-- Same function as in 005, plus the tags. When the row has no tag_ids (an older app), the tags the
-- note has on the server are left as they are.
create or replace function public.sync_push_note(p_row jsonb, p_base_revision integer)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  found_row public.notes;
  saved public.notes;
  with_tags boolean := coalesce(jsonb_typeof(p_row -> 'tag_ids') = 'array', false);
  new_tags uuid[] := public.sync_tag_ids(p_row);
begin
  if exists (select 1 from public.purged_notes where id = (p_row ->> 'id')::uuid) then
    return jsonb_build_object('status', 'purged');
  end if;

  select * into found_row from public.notes where id = (p_row ->> 'id')::uuid for update;

  if not found then
    insert into public.notes (
      id, title, content, folder_id, tag_ids, created_at, updated_at, deleted_at,
      device_id, device_name
    ) values (
      (p_row ->> 'id')::uuid,
      p_row ->> 'title',
      p_row ->> 'content',
      (p_row ->> 'folder_id')::uuid,
      new_tags,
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
    and (not with_tags or found_row.tag_ids is not distinct from new_tags)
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
    tag_ids = case when with_tags then new_tags else found_row.tag_ids end,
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

-- Sends a tag. It never conflicts: a tag that is new is written as it is, and one that exists is
-- only changed by a change that is more recent than the one the server has. The answer is the tag
-- as it is on the server after the call, so the device follows it.
create or replace function public.sync_push_tag(p_row jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  found_row public.tags;
  saved public.tags;
begin
  select * into found_row from public.tags where id = (p_row ->> 'id')::uuid for update;

  if not found then
    insert into public.tags (
      id, name, color, created_at, updated_at, deleted_at, device_id, device_name
    ) values (
      (p_row ->> 'id')::uuid,
      p_row ->> 'name',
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
    update public.tags set
      name = p_row ->> 'name',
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

revoke all on function public.sync_tag_ids(jsonb) from public, anon;
revoke all on function public.sync_push_note(jsonb, integer) from public, anon;
revoke all on function public.sync_push_tag(jsonb) from public, anon;
grant execute on function public.sync_tag_ids(jsonb) to authenticated;
grant execute on function public.sync_push_note(jsonb, integer) to authenticated;
grant execute on function public.sync_push_tag(jsonb) to authenticated;
