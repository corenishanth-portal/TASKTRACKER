-- TaskTrack Supabase Storage Buckets & Columns for Profile Pictures & Work Attachments

-- 1. Add avatar_url to profiles and attachments JSONB to works
alter table public.profiles
  add column if not exists avatar_url text default '';

alter table public.works
  add column if not exists attachments jsonb not null default '[]'::jsonb;

-- 2. Create Storage Buckets (avatars & work-attachments)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('work-attachments', 'work-attachments', false, 15728640, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

-- 3. Storage RLS Policies for avatars
drop policy if exists "Authenticated users can view avatars" on storage.objects;
create policy "Authenticated users can view avatars"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'avatars');

drop policy if exists "Users can upload own avatar" on storage.objects;
create policy "Users can upload own avatar"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can update own avatar" on storage.objects;
create policy "Users can update own avatar"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 4. Storage RLS Policies for work-attachments
drop policy if exists "Authenticated users can view work attachments" on storage.objects;
create policy "Authenticated users can view work attachments"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'work-attachments');

drop policy if exists "Authenticated users can upload work attachments" on storage.objects;
create policy "Authenticated users can upload work attachments"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'work-attachments');

drop policy if exists "Authenticated users can delete own work attachments" on storage.objects;
create policy "Authenticated users can delete own work attachments"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'work-attachments'
    and owner = auth.uid()
  );
