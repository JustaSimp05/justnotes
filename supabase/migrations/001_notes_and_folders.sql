-- Notes and folders of every account, for sync.
--
-- Run this once in the SQL editor of the Supabase project (SQL Editor > New query > Run).
-- It is safe to run again: it only creates what is missing and replaces policies and triggers.
--
-- Rules it sets up:
--   * Every row belongs to one user, and a user can only see and change their own rows (RLS).
--   * The anonymous key (the one inside the app) can do nothing without a signed-in user.
--   * Nothing is ever overwritten by the server: it only counts revisions and orders changes, so
--     the app can tell when two devices edited the same row and keep both versions.

-- The order of the changes. Devices ask "what changed after this number?".
create sequence if not exists public.sync_change_seq;

create table if not exists public.folders (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  parent_id uuid,
  color text,
  -- Milliseconds since 1970, as in the app.
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint,
  -- Set by the server on every write.
  revision integer not null default 1,
  change_seq bigint not null default 0,
  -- The device that wrote the last change.
  device_id text,
  device_name text
);

create table if not exists public.notes (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default '',
  content text not null default '',
  folder_id uuid,
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint,
  revision integer not null default 1,
  change_seq bigint not null default 0,
  device_id text,
  device_name text
);

create index if not exists folders_user_change_idx on public.folders (user_id, change_seq);
create index if not exists notes_user_change_idx on public.notes (user_id, change_seq);

-- On every write: count the revision, take the next place in the order of changes, and never let
-- the owner or the id change.
create or replace function public.sync_touch_row()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.id := old.id;
    new.user_id := old.user_id;
    new.revision := old.revision + 1;
  else
    new.revision := 1;
  end if;
  new.change_seq := nextval('public.sync_change_seq');
  return new;
end;
$$;

drop trigger if exists folders_sync_touch on public.folders;
create trigger folders_sync_touch
  before insert or update on public.folders
  for each row execute function public.sync_touch_row();

drop trigger if exists notes_sync_touch on public.notes;
create trigger notes_sync_touch
  before insert or update on public.notes
  for each row execute function public.sync_touch_row();

-- Row level security: each user only reaches their own rows.
alter table public.folders enable row level security;
alter table public.notes enable row level security;

drop policy if exists "folders: own rows" on public.folders;
create policy "folders: own rows" on public.folders
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "notes: own rows" on public.notes;
create policy "notes: own rows" on public.notes
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Without a signed-in user the tables are closed, whatever the policies say.
revoke all on public.folders from anon;
revoke all on public.notes from anon;
grant select, insert, update, delete on public.folders to authenticated;
grant select, insert, update, delete on public.notes to authenticated;
grant usage on sequence public.sync_change_seq to authenticated;
