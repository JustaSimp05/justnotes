-- Lets the apps hear right away about changes in the pins and the tags, like they already do for
-- the notes, the folders, the pictures and the schedules (see 004).
--
-- Run this once in the SQL editor of the Supabase project, after 001 to 008. It is safe to run
-- again: a table that is already in the publication is left as it is.
--
-- The apps only use the message as a knock on the door ("something changed"): they then ask for
-- what changed in the usual way, so the rules about revisions do not change. Row level security
-- applies to these messages too, so a user only hears about their own rows.

do $$
declare
  t text;
begin
  foreach t in array array['pins', 'tags'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;
