-- TaskTrack Multi-Organization / Workspace Data Isolation
-- Separates profiles, works, messages, notifications, and activities by org_id.

-- 1. Organizations table
create table if not exists public.organizations (
  id text primary key,
  name text not null check (char_length(name) between 1 and 120),
  created_at timestamptz not null default now()
);

insert into public.organizations (id, name)
values ('default_org', 'Default Workspace')
on conflict (id) do nothing;

alter table public.organizations enable row level security;

-- 2. Add org_id to all 5 core tables (defaulting to 'default_org' for seamless compatibility)
alter table public.profiles
  add column if not exists org_id text not null default 'default_org' references public.organizations(id) on delete cascade;

alter table public.works
  add column if not exists org_id text not null default 'default_org' references public.organizations(id) on delete cascade;

alter table public.work_messages
  add column if not exists org_id text not null default 'default_org' references public.organizations(id) on delete cascade;

alter table public.notifications
  add column if not exists org_id text not null default 'default_org' references public.organizations(id) on delete cascade;

alter table public.activities
  add column if not exists org_id text not null default 'default_org' references public.organizations(id) on delete cascade;

create index if not exists idx_profiles_org_id on public.profiles (org_id);
create index if not exists idx_works_org_id on public.works (org_id);
create index if not exists idx_work_messages_org_id on public.work_messages (org_id);
create index if not exists idx_notifications_org_id on public.notifications (org_id);
create index if not exists idx_activities_org_id on public.activities (org_id);

-- 3. Helper to resolve the signed-in user's organization
create or replace function public.current_user_org_id()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select org_id from public.profiles where auth_id = auth.uid() or uid = auth.uid()::text limit 1),
    'default_org'
  );
$$;

-- 4. Organizations policy
drop policy if exists "Users can view their own organization" on public.organizations;
create policy "Users can view their own organization"
  on public.organizations for select
  to authenticated
  using (id = public.current_user_org_id());

-- 5. Replace RLS policies to enforce org_id isolation on every table

-- PROFILES
drop policy if exists "Authenticated users can view team profiles" on public.profiles;
create policy "Users can view profiles in their organization"
  on public.profiles for select
  to authenticated
  using (org_id = public.current_user_org_id());

drop policy if exists "Users can insert own profile or superadmin can insert any" on public.profiles;
create policy "Users can insert own profile or org superadmin can insert"
  on public.profiles for insert
  to authenticated
  with check (
    org_id = public.current_user_org_id()
    and (
      public.is_superadmin()
      or (auth_id = auth.uid() and role = 'staff' and is_next_important_lead = false)
    )
  );

drop policy if exists "Users can update own non-privileged fields or superadmin can update any" on public.profiles;
create policy "Users can update own profile or org superadmin can update"
  on public.profiles for update
  to authenticated
  using (
    org_id = public.current_user_org_id()
    and (
      public.is_superadmin()
      or auth_id = auth.uid()
      or uid = auth.uid()::text
    )
  )
  with check (
    org_id = public.current_user_org_id()
    and (
      public.is_superadmin()
      or (
        (auth_id = auth.uid() or uid = auth.uid()::text)
        and role = (select p.role from public.profiles p where p.uid = profiles.uid)
        and is_next_important_lead = (select p.is_next_important_lead from public.profiles p where p.uid = profiles.uid)
      )
    )
  );

drop policy if exists "Only superadmin can delete profiles" on public.profiles;
create policy "Only org superadmin can delete profiles"
  on public.profiles for delete
  to authenticated
  using (
    org_id = public.current_user_org_id()
    and public.is_superadmin()
  );

-- WORKS
drop policy if exists "Users can view works they lead, are assigned to, or if superadmin" on public.works;
create policy "Users can view org works they lead, are assigned to, or if superadmin"
  on public.works for select
  to authenticated
  using (
    org_id = public.current_user_org_id()
    and (
      public.is_superadmin()
      or lead_id = public.current_user_uid()
      or created_by = public.current_user_uid()
      or public.current_user_uid() = any(staff_ids)
    )
  );

drop policy if exists "Leads and superadmin can create works" on public.works;
create policy "Org leads and superadmin can create works"
  on public.works for insert
  to authenticated
  with check (
    org_id = public.current_user_org_id()
    and public.is_lead_or_admin()
  );

drop policy if exists "Assigned staff, leads, and superadmin can update works" on public.works;
create policy "Assigned org staff, leads, and superadmin can update works"
  on public.works for update
  to authenticated
  using (
    org_id = public.current_user_org_id()
    and (
      public.is_superadmin()
      or lead_id = public.current_user_uid()
      or public.current_user_uid() = any(staff_ids)
    )
  );

drop policy if exists "Leads and superadmin can delete works" on public.works;
create policy "Org leads and superadmin can delete works"
  on public.works for delete
  to authenticated
  using (
    org_id = public.current_user_org_id()
    and (
      public.is_superadmin()
      or lead_id = public.current_user_uid()
    )
  );

-- WORK MESSAGES
drop policy if exists "Work participants can view messages" on public.work_messages;
create policy "Org work participants can view messages"
  on public.work_messages for select
  to authenticated
  using (
    org_id = public.current_user_org_id()
    and (
      public.is_superadmin()
      or exists (
        select 1 from public.works w
        where w.id = work_messages.work_id
          and w.org_id = public.current_user_org_id()
          and (w.lead_id = public.current_user_uid() or public.current_user_uid() = any(w.staff_ids))
      )
    )
  );

drop policy if exists "Work participants can post messages" on public.work_messages;
create policy "Org work participants can post messages"
  on public.work_messages for insert
  to authenticated
  with check (
    org_id = public.current_user_org_id()
    and (
      public.is_superadmin()
      or exists (
        select 1 from public.works w
        where w.id = work_messages.work_id
          and w.org_id = public.current_user_org_id()
          and (w.lead_id = public.current_user_uid() or public.current_user_uid() = any(w.staff_ids))
      )
    )
  );

drop policy if exists "Sender or superadmin can delete messages" on public.work_messages;
create policy "Sender or org superadmin can delete messages"
  on public.work_messages for delete
  to authenticated
  using (
    org_id = public.current_user_org_id()
    and (
      public.is_superadmin()
      or sender_id = public.current_user_uid()
    )
  );

-- NOTIFICATIONS
drop policy if exists "Users can view own notifications or superadmin views all" on public.notifications;
create policy "Users can view own org notifications or superadmin views all"
  on public.notifications for select
  to authenticated
  using (
    org_id = public.current_user_org_id()
    and (
      public.is_superadmin()
      or user_id = public.current_user_uid()
    )
  );

drop policy if exists "Authenticated team members can create notifications" on public.notifications;
create policy "Org team members can create notifications"
  on public.notifications for insert
  to authenticated
  with check (org_id = public.current_user_org_id());

drop policy if exists "Users can update or delete own notifications" on public.notifications;
create policy "Users can update own org notifications"
  on public.notifications for update
  to authenticated
  using (
    org_id = public.current_user_org_id()
    and (public.is_superadmin() or user_id = public.current_user_uid())
  );

drop policy if exists "Users can delete own notifications or superadmin deletes any" on public.notifications;
create policy "Users can delete own org notifications"
  on public.notifications for delete
  to authenticated
  using (
    org_id = public.current_user_org_id()
    and (public.is_superadmin() or user_id = public.current_user_uid())
  );

-- ACTIVITIES
drop policy if exists "Authenticated users can view activities" on public.activities;
create policy "Users can view activities in their organization"
  on public.activities for select
  to authenticated
  using (org_id = public.current_user_org_id());

drop policy if exists "Authenticated users can append activities" on public.activities;
create policy "Users can append activities in their organization"
  on public.activities for insert
  to authenticated
  with check (org_id = public.current_user_org_id());

drop policy if exists "Only superadmin can delete activities" on public.activities;
create policy "Only org superadmin can delete activities"
  on public.activities for delete
  to authenticated
  using (
    org_id = public.current_user_org_id()
    and public.is_superadmin()
  );
