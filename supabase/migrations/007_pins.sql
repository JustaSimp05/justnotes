-- Pinned notes, for sync.
--
-- Run this once in the SQL editor of the Supabase project, after 001 to 006. It is safe to run
-- again: it only creates what is missing and replaces policies, triggers and functions.
--
-- Rules it sets up:
--   * A pin is a row of its own, owned by one user like every other row (RLS). Its id is the id of
--     the note that is pinned. Pinning never changes the note row, so a note can be pinned on one
--     device while it is edited on another without any conflict.
--   * pin_rank says where the note goes among the pinned ones: the higher, the nearer the top. It
--     has decimals, so a note can be put between two others without touching them.
--   * A pin that is taken off stays as a row with deleted_at set, so the other devices learn it.
--   * A pin has no versions to fight about: where a note sits among the pinned ones is cheap to set
--     again and has no text of the user in it. The most recent change wins, as for tags and pictures.
--   * Devices that do not know about pins (an older app) never touch this table, so nothing
--     changes for them.

create table if not exists public.pins (
  -- The id of the pinned note.
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  pin_rank double precision not null,
  updated_at bigint not null,
  deleted_at bigint,
  revision integer not null default 1,
  change_seq bigint not null default 0,
  device_id text,
  device_name text
);

create index if not exists pins_user_change_idx on public.pins (user_id, change_seq);

-- The revision and the place in the order of changes (the function is made in 001).
drop trigger if exists pins_sync_touch on public.pins;
create trigger pins_sync_touch
  before insert or update on public.pins
  for each row execute function public.sync_touch_row();

alter table public.pins enable row level security;

drop policy if exists "pins: own rows" on public.pins;
create policy "pins: own rows" on public.pins
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.pins from anon;
grant select, insert, update, delete on public.pins to authenticated;

-- Sends a pin. It never conflicts: a pin that is new is written as it is, and one that exists is
-- only changed by a change that is more recent than the one the server has. The answer is the pin
-- as it is on the server after the call, so the device follows it.
create or replace function public.sync_push_pin(p_row jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  found_row public.pins;
  saved public.pins;
begin
  select * into found_row from public.pins where id = (p_row ->> 'id')::uuid for update;

  if not found then
    insert into public.pins (
      id, pin_rank, updated_at, deleted_at, device_id, device_name
    ) values (
      (p_row ->> 'id')::uuid,
      (p_row ->> 'pin_rank')::double precision,
      (p_row ->> 'updated_at')::bigint,
      (p_row ->> 'deleted_at')::bigint,
      p_row ->> 'device_id',
      p_row ->> 'device_name'
    )
    returning * into saved;
    return jsonb_build_object('row', to_jsonb(saved));
  end if;

  if (p_row ->> 'updated_at')::bigint > found_row.updated_at then
    update public.pins set
      pin_rank = (p_row ->> 'pin_rank')::double precision,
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

revoke all on function public.sync_push_pin(jsonb) from public, anon;
grant execute on function public.sync_push_pin(jsonb) to authenticated;
