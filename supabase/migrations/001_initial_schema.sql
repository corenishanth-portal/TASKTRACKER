-- TaskTrack Initial PostgreSQL Schema for Supabase
-- Migrated from Firebase Firestore blueprint

create extension if not exists "pgcrypto";

-- 1. Team Member Profiles (admin, lead, staff)
create table if not exists public.profiles (
  uid text primary key,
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
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_email on public.profiles (lower(email));
create index if not exists idx_profiles_role on public.profiles (role);
create index if not exists idx_profiles_auth_id on public.profiles (auth_id);

-- 2. Scheduled Works
create table if not exists public.works (
  id text primary key,
  title text not null check (char_length(title) between 2 and 160),
  description text not null default '' check (char_length(description) <= 1000),
  schedule_type text not null default 'upcoming' check (schedule_type in ('instant', 'everyday', 'upcoming')),
  total_hours numeric not null default 8 check (total_hours >= 0.25),
  calculated_days numeric not null default 1 check (calculated_days >= 0),
  scheduled_start_at timestamptz,
  scheduled_end_at timestamptz,
  end_alarm_triggered_at timestamptz,
  post_end_reminder_minutes integer not null default 10 check (post_end_reminder_minutes >= 1),
  last_post_end_reminder_at timestamptz,
  created_by text not null,
  lead_id text not null,
  staff_ids text[] not null default '{}',
  steps jsonb not null default '[]'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'ongoing', 'completed')),
  auto_reminder_minutes integer not null default 30 check (auto_reminder_minutes >= 1),
  last_auto_reminder_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  total_duration_seconds integer not null default 0 check (total_duration_seconds >= 0),
  is_priority boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_works_lead_id on public.works (lead_id);
create index if not exists idx_works_status on public.works (status);
create index if not exists idx_works_staff_ids on public.works using gin (staff_ids);

-- 3. Work Messages & Problem Reports
create table if not exists public.work_messages (
  id text primary key,
  work_id text not null references public.works(id) on delete cascade,
  sender_id text not null,
  sender_name text not null check (char_length(sender_name) between 1 and 100),
  sender_role text not null check (sender_role in ('admin', 'lead', 'staff')),
  recipient_id text default '',
  recipient_name text default '',
  body text not null check (char_length(body) between 1 and 600),
  is_problem boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_work_messages_work_id on public.work_messages (work_id, created_at desc);

-- 4. Notifications
create table if not exists public.notifications (
  id text primary key,
  user_id text not null,
  type text not null check (
    type in (
      'work_assigned',
      'step_reminder',
      'auto_nudge',
      'work_started',
      'work_completed',
      'problem_reported',
      'lead_promoted',
      'end_alarm',
      'manual_reminder'
    )
  ),
  title text not null check (char_length(title) between 1 and 140),
  body text not null check (char_length(body) between 1 and 800),
  work_id text default '',
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_id on public.notifications (user_id, created_at desc);

-- 5. Immutable Activity Logs
create table if not exists public.activities (
  id text primary key,
  actor_id text not null,
  actor_name text not null check (char_length(actor_name) between 1 and 100),
  action text not null check (char_length(action) between 1 and 80),
  summary text not null check (char_length(summary) between 1 and 300),
  work_id text default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_activities_created_at on public.activities (created_at desc);

-- Auto-update updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_works_updated_at on public.works;
create trigger trg_works_updated_at
  before update on public.works
  for each row execute function public.set_updated_at();
