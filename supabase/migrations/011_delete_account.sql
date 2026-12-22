-- Deleting an account from the app. Run once in the SQL editor of Supabase. It is safe to run it
-- again.
--
-- Every table of the app points to auth.users with "on delete cascade", so deleting the user takes
-- its rows with it. The files of the storage are not rows: the app removes them first, through the
-- storage, which needs the permission added here.

drop policy if exists "note-images: remove own" on storage.objects;
create policy "note-images: remove own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'note-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- A user can delete only itself. With confirm false nothing happens: the app uses that to know the
-- function is there before it removes any file.
create or replace function public.delete_own_account(confirm boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  if confirm then
    delete from auth.users where id = auth.uid();
  end if;
end;
$$;

revoke all on function public.delete_own_account(boolean) from public, anon;
grant execute on function public.delete_own_account(boolean) to authenticated;
