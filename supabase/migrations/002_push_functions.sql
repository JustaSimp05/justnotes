-- Functions the app calls to send a note or a folder without overwriting anybody's work.
--
-- Run this once in the SQL editor of the Supabase project, after 001. It is safe to run again.
--
-- Each call says which revision of the row the device knew (p_base_revision, 0 when it never saw
-- the row). The answer is one of:
--   saved     the row was written (or it already had exactly this content, as in a retry)
--   conflict  the row changed on the server after the device saw it: nothing is written, and the
--             row that is on the server is returned so both versions can be kept
-- The functions run with the rights of the user, so row level security still applies.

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

  -- The same content is already there: a retry after an answer that got lost, or the same note
  -- sent by two devices. There is nothing to write and nothing to fight about.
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

create or replace function public.sync_push_folder(p_row jsonb, p_base_revision integer)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  found_row public.folders;
  saved public.folders;
begin
  select * into found_row from public.folders where id = (p_row ->> 'id')::uuid for update;

  if not found then
    insert into public.folders (
      id, name, parent_id, color, created_at, updated_at, deleted_at, device_id, device_name
    ) values (
      (p_row ->> 'id')::uuid,
      p_row ->> 'name',
      (p_row ->> 'parent_id')::uuid,
      p_row ->> 'color',
      (p_row ->> 'created_at')::bigint,
      (p_row ->> 'updated_at')::bigint,
      (p_row ->> 'deleted_at')::bigint,
      p_row ->> 'device_id',
      p_row ->> 'device_name'
    )
    returning * into saved;
    return jsonb_build_object('status', 'saved', 'row', to_jsonb(saved));
  end if;

  if found_row.name is not distinct from p_row ->> 'name'
    and found_row.parent_id is not distinct from (p_row ->> 'parent_id')::uuid
    and found_row.color is not distinct from p_row ->> 'color'
    and found_row.created_at is not distinct from (p_row ->> 'created_at')::bigint
    and found_row.updated_at is not distinct from (p_row ->> 'updated_at')::bigint
    and found_row.deleted_at is not distinct from (p_row ->> 'deleted_at')::bigint
  then
    return jsonb_build_object('status', 'saved', 'row', to_jsonb(found_row));
  end if;

  if found_row.revision <> coalesce(p_base_revision, 0) then
    return jsonb_build_object('status', 'conflict', 'row', to_jsonb(found_row));
  end if;

  update public.folders set
    name = p_row ->> 'name',
    parent_id = (p_row ->> 'parent_id')::uuid,
    color = p_row ->> 'color',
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

-- Only people who are signed in can call them.
revoke all on function public.sync_push_note(jsonb, integer) from public, anon;
revoke all on function public.sync_push_folder(jsonb, integer) from public, anon;
grant execute on function public.sync_push_note(jsonb, integer) to authenticated;
grant execute on function public.sync_push_folder(jsonb, integer) to authenticated;
