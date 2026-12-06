-- TaskTrack Direct Google OAuth (Individual Client ID) + Permanent Session Support
-- Allows frontend using Direct Google OAuth (without Supabase Auth JWT) to read/write tables
-- while storing all users, logins, and logout permissions in public."user".

alter table public."user"
  add column if not exists permanent_session boolean not null default true,
  add column if not exists last_login_at timestamptz;

-- Allow anon + authenticated client access for Direct Google OAuth mode
do $$
declare
  tbl text;
begin
  foreach tbl in array array['organizations', 'user', 'works', 'work_messages', 'notifications', 'activities']
  loop
    execute format('drop policy if exists "Direct OAuth read %s" on public.%I', tbl, tbl);
    execute format('create policy "Direct OAuth read %s" on public.%I for select to anon, authenticated using (true)', tbl, tbl);

    execute format('drop policy if exists "Direct OAuth write %s" on public.%I', tbl, tbl);
    execute format('create policy "Direct OAuth write %s" on public.%I for insert to anon, authenticated with check (true)', tbl, tbl);

    execute format('drop policy if exists "Direct OAuth update %s" on public.%I', tbl, tbl);
    execute format('create policy "Direct OAuth update %s" on public.%I for update to anon, authenticated using (true) with check (true)', tbl, tbl);

    execute format('drop policy if exists "Direct OAuth delete %s" on public.%I', tbl, tbl);
    execute format('create policy "Direct OAuth delete %s" on public.%I for delete to anon, authenticated using (true)', tbl, tbl);
  end loop;
end $$;
