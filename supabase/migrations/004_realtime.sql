-- Lets the apps hear about changes right away, instead of waiting for the next round of sync.
--
-- Run this once in the SQL editor of the Supabase project, after 001, 002 and 003. It is safe to
-- run again: a table that is already in the publication is left as it is.
--
-- The apps only use the message as a knock on the door ("something changed"): they then ask for
-- what changed in the usual way, so the rules about revisions and conflicts do not change. Row
-- level security applies to these messages too, so a user only hears about their own rows.

do $$
declare
  t text;
begin
  foreach t in array array['notes', 'folders', 'images'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;
