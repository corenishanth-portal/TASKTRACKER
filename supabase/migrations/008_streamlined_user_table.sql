-- TaskTrack Streamlined "user" Table & Role Indicators (superadmin, admin, staff, non_staff)
-- 1. Streamlines public."user" down to 12 essential columns.
-- 2. Sets role constraint to ('superadmin', 'admin', 'lead', 'staff', 'non_staff').
-- 3. Sets corenishanth@gmail.com as role = 'superadmin'.

-- Drop dependent policies on "user" before altering columns
drop policy if exists "Org members can view user table" on public."user";
drop policy if exists "Hierarchy insert on user table" on public."user";
drop policy if exists "Hierarchy update on user table" on public."user";
drop policy if exists "Hierarchy delete on user table" on public."user";

-- Update role constraint to include superadmin and non_staff
alter table public."user" drop constraint if exists user_role_check;
alter table public."user"
  add constraint user_role_check
  check (role in ('superadmin', 'admin', 'lead', 'staff', 'non_staff'));

-- Ensure corenishanth@gmail.com is marked as superadmin
update public."user"
set role = 'superadmin',
    updated_at = now()
where lower(email) = 'corenishanth@gmail.com';

-- Drop extra/redundant columns to keep "user" table clean and minimal
alter table public."user"
  drop column if exists auth_id,
  drop column if exists staff_category,
  drop column if exists is_next_important_lead,
  drop column if exists lead_id,
  drop column if exists department,
  drop column if exists created_by,
  drop column if exists permanent_session,
  drop column if exists last_login_at,
  drop column if exists logout_requested_at;

-- Update helper functions to reference the streamlined "user" table
create or replace function public.current_user_uid()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select uid from public."user" where lower(email) = lower(auth.jwt() ->> 'email') limit 1),
    auth.uid()::text
  );
$$;

create or replace function public.current_user_org_id()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select org_id from public."user" where lower(email) = lower(auth.jwt() ->> 'email') limit 1),
    'default_org'
  );
$$;

create or replace function public.is_superadmin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    lower(auth.jwt() ->> 'email') = 'corenishanth@gmail.com',
    false
  )
  or exists (
    select 1
    from public."user"
    where lower(email) = 'corenishanth@gmail.com'
      and role = 'superadmin'
      and uid = public.current_user_uid()
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_superadmin()
  or exists (
    select 1
    from public."user"
    where lower(email) = lower(auth.jwt() ->> 'email')
      and role in ('superadmin', 'admin')
  );
$$;

create or replace function public.is_lead_or_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_superadmin()
  or exists (
    select 1
    from public."user"
    where lower(email) = lower(auth.jwt() ->> 'email')
      and role in ('superadmin', 'admin', 'lead')
  );
$$;

notify pgrst, 'reload schema';
