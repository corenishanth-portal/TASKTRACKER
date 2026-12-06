-- TaskTrack "user" Table + Sole Superadmin (corenishanth@gmail.com) Hierarchy
-- Rules:
--   1. Only corenishanth@gmail.com is Superadmin.
--   2. Superadmin adds/manages Admins (and any staff/lead).
--   3. Admins add/manage Staff & Leads (cannot add/edit/delete Admins or Superadmin).

-- 1. Create public."user" table
create table if not exists public."user" (
  uid text primary key,
  org_id text not null default 'default_org' references public.organizations(id) on delete cascade,
  auth_id uuid unique references auth.users(id) on delete set null,
  name text not null check (char_length(name) between 1 and 100),
  email text unique not null check (char_length(email) between 3 and 160),
  phone text not null default '+91 0000000000' check (char_length(phone) between 5 and 24),
  role text not null default 'staff' check (role in ('admin', 'lead', 'staff')),
  staff_status text not null default 'active' check (staff_status in ('active', 'on_duty', 'busy', 'offline')),
  staff_category text not null default 'non_teaching' check (staff_category in ('teaching', 'non_teaching')),
  is_next_important_lead boolean not null default false,
  lead_id text default '',
  department text default '' check (char_length(department) <= 80),
  avatar_url text default '',
  created_by text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_email on public."user" (lower(email));
create index if not exists idx_user_role on public."user" (role);
create index if not exists idx_user_org_id on public."user" (org_id);
create index if not exists idx_user_auth_id on public."user" (auth_id);

-- Migrate any existing rows from public.profiles into public."user"
insert into public."user" (
  uid, org_id, auth_id, name, email, phone, role, staff_status,
  staff_category, is_next_important_lead, lead_id, department, avatar_url, created_at, updated_at
)
select
  uid, coalesce(org_id, 'default_org'), auth_id, name, email, phone, role, staff_status,
  staff_category, is_next_important_lead, lead_id, department, coalesce(avatar_url, ''), created_at, updated_at
from public.profiles
on conflict (uid) do nothing;

-- Ensure sole Superadmin record exists for corenishanth@gmail.com
insert into public."user" (uid, org_id, name, email, phone, role, staff_status, staff_category, department)
values (
  'admin_1',
  'default_org',
  'Nishanth V',
  'corenishanth@gmail.com',
  '+91 98400 11001',
  'admin',
  'active',
  'non_teaching',
  'School Campus HQ'
)
on conflict (email) do update
  set role = 'admin',
      updated_at = now();

drop trigger if exists trg_user_updated_at on public."user";
create trigger trg_user_updated_at
  before update on public."user"
  for each row execute function public.set_updated_at();

alter table public."user" enable row level security;

-- 2. Update helper functions to read from public."user" and enforce sole Superadmin
create or replace function public.current_user_uid()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select uid from public."user" where auth_id = auth.uid() limit 1),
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
    (select org_id from public."user" where auth_id = auth.uid() or uid = auth.uid()::text limit 1),
    'default_org'
  );
$$;

-- Strictly true ONLY for corenishanth@gmail.com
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
    where (auth_id = auth.uid() or uid = auth.uid()::text)
      and lower(email) = 'corenishanth@gmail.com'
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
    where (auth_id = auth.uid() or uid = auth.uid()::text)
      and role = 'admin'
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
    where (auth_id = auth.uid() or uid = auth.uid()::text)
      and role in ('admin', 'lead')
  );
$$;

-- 3. RLS Policies on public."user"
drop policy if exists "Org members can view user table" on public."user";
create policy "Org members can view user table"
  on public."user" for select
  to authenticated
  using (org_id = public.current_user_org_id());

drop policy if exists "Hierarchy insert on user table" on public."user";
create policy "Hierarchy insert on user table"
  on public."user" for insert
  to authenticated
  with check (
    org_id = public.current_user_org_id()
    and (
      -- Superadmin (corenishanth@gmail.com) can add admins, leads, and staff
      public.is_superadmin()
      -- Admins can add leads and staff (never admins)
      or (public.is_admin() and role in ('lead', 'staff'))
      -- Self-onboarding fallback as staff only
      or (auth_id = auth.uid() and role = 'staff' and is_next_important_lead = false)
    )
  );

drop policy if exists "Hierarchy update on user table" on public."user";
create policy "Hierarchy update on user table"
  on public."user" for update
  to authenticated
  using (
    org_id = public.current_user_org_id()
    and (
      public.is_superadmin()
      or (public.is_admin() and role in ('lead', 'staff') and lower(email) <> 'corenishanth@gmail.com')
      or auth_id = auth.uid()
      or uid = auth.uid()::text
    )
  )
  with check (
    org_id = public.current_user_org_id()
    and (
      public.is_superadmin()
      or (public.is_admin() and role in ('lead', 'staff') and lower(email) <> 'corenishanth@gmail.com')
      or (
        (auth_id = auth.uid() or uid = auth.uid()::text)
        and role = (select u.role from public."user" u where u.uid = "user".uid)
        and is_next_important_lead = (select u.is_next_important_lead from public."user" u where u.uid = "user".uid)
      )
    )
  );

drop policy if exists "Hierarchy delete on user table" on public."user";
create policy "Hierarchy delete on user table"
  on public."user" for delete
  to authenticated
  using (
    org_id = public.current_user_org_id()
    and lower(email) <> 'corenishanth@gmail.com'
    and (
      public.is_superadmin()
      or (public.is_admin() and role in ('lead', 'staff'))
    )
  );
