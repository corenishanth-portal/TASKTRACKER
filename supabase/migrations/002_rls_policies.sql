-- TaskTrack Row Level Security (RLS) Policies

alter table public.profiles enable row level security;
alter table public.works enable row level security;
alter table public.work_messages enable row level security;
alter table public.notifications enable row level security;
alter table public.activities enable row level security;

-- Helper functions for role checks
create or replace function public.current_user_uid()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select uid from public.profiles where auth_id = auth.uid() limit 1),
    auth.uid()::text
  );
$$;

create or replace function public.is_superadmin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where (auth_id = auth.uid() or uid = auth.uid()::text)
      and (role = 'admin' or lower(email) = 'corenishanth@gmail.com')
  );
$$;

create or replace function public.is_lead_or_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where (auth_id = auth.uid() or uid = auth.uid()::text)
      and role in ('admin', 'lead')
  );
$$;

-- PROFILES policies
create policy "Authenticated users can view team profiles"
  on public.profiles for select
  to authenticated
  using (true);

create policy "Users can insert own profile or superadmin can insert any"
  on public.profiles for insert
  to authenticated
  with check (
    public.is_superadmin()
    or (auth_id = auth.uid() and role = 'staff' and is_next_important_lead = false)
  );

create policy "Users can update own non-privileged fields or superadmin can update any"
  on public.profiles for update
  to authenticated
  using (
    public.is_superadmin()
    or auth_id = auth.uid()
    or uid = auth.uid()::text
  )
  with check (
    public.is_superadmin()
    or (
      (auth_id = auth.uid() or uid = auth.uid()::text)
      and role = (select p.role from public.profiles p where p.uid = profiles.uid)
      and is_next_important_lead = (select p.is_next_important_lead from public.profiles p where p.uid = profiles.uid)
    )
  );

create policy "Only superadmin can delete profiles"
  on public.profiles for delete
  to authenticated
  using (public.is_superadmin());

-- WORKS policies
create policy "Users can view works they lead, are assigned to, or if superadmin"
  on public.works for select
  to authenticated
  using (
    public.is_superadmin()
    or lead_id = public.current_user_uid()
    or created_by = public.current_user_uid()
    or public.current_user_uid() = any(staff_ids)
  );

create policy "Leads and superadmin can create works"
  on public.works for insert
  to authenticated
  with check (public.is_lead_or_admin());

create policy "Assigned staff, leads, and superadmin can update works"
  on public.works for update
  to authenticated
  using (
    public.is_superadmin()
    or lead_id = public.current_user_uid()
    or public.current_user_uid() = any(staff_ids)
  );

create policy "Leads and superadmin can delete works"
  on public.works for delete
  to authenticated
  using (
    public.is_superadmin()
    or lead_id = public.current_user_uid()
  );

-- WORK MESSAGES policies
create policy "Work participants can view messages"
  on public.work_messages for select
  to authenticated
  using (
    public.is_superadmin()
    or exists (
      select 1 from public.works w
      where w.id = work_messages.work_id
        and (w.lead_id = public.current_user_uid() or public.current_user_uid() = any(w.staff_ids))
    )
  );

create policy "Work participants can post messages"
  on public.work_messages for insert
  to authenticated
  with check (
    public.is_superadmin()
    or exists (
      select 1 from public.works w
      where w.id = work_messages.work_id
        and (w.lead_id = public.current_user_uid() or public.current_user_uid() = any(w.staff_ids))
    )
  );

create policy "Sender or superadmin can delete messages"
  on public.work_messages for delete
  to authenticated
  using (
    public.is_superadmin()
    or sender_id = public.current_user_uid()
  );

-- NOTIFICATIONS policies
create policy "Users can view own notifications or superadmin views all"
  on public.notifications for select
  to authenticated
  using (
    public.is_superadmin()
    or user_id = public.current_user_uid()
  );

create policy "Authenticated team members can create notifications"
  on public.notifications for insert
  to authenticated
  with check (true);

create policy "Users can update or delete own notifications"
  on public.notifications for update
  to authenticated
  using (public.is_superadmin() or user_id = public.current_user_uid());

create policy "Users can delete own notifications or superadmin deletes any"
  on public.notifications for delete
  to authenticated
  using (public.is_superadmin() or user_id = public.current_user_uid());

-- ACTIVITIES policies
create policy "Authenticated users can view activities"
  on public.activities for select
  to authenticated
  using (true);

create policy "Authenticated users can append activities"
  on public.activities for insert
  to authenticated
  with check (true);

create policy "Only superadmin can delete activities"
  on public.activities for delete
  to authenticated
  using (public.is_superadmin());
