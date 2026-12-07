-- TaskTrack Complete Real-Time & Expo Push Notification System
-- Tables: notifications, user_push_tokens, notification_preferences, notification_delivery_logs

-- 1. Upgrade public.notifications with full relational & read-tracking fields
alter table public.notifications
  add column if not exists recipient_user_id text,
  add column if not exists sender_user_id text default '',
  add column if not exists task_id text,
  add column if not exists task_title text default '',
  add column if not exists notification_type text,
  add column if not exists message text default '',
  add column if not exists is_read boolean not null default false,
  add column if not exists read_at timestamptz;

-- Backfill existing rows cleanly
update public.notifications
set
  recipient_user_id = coalesce(recipient_user_id, user_id),
  task_id = coalesce(task_id, nullif(work_id, '')),
  notification_type = coalesce(notification_type, type),
  message = case when message = '' then body else message end,
  is_read = coalesce(is_read, read)
where recipient_user_id is null or notification_type is null;

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications
  add constraint notifications_type_check check (
    type in (
      'work_assigned',
      'task_accepted',
      'step_reminder',
      'auto_nudge',
      'work_started',
      'task_progress',
      'work_completed',
      'evidence_submitted',
      'extension_requested',
      'task_reopened',
      'admin_message',
      'deadline_reminder',
      'problem_reported',
      'lead_promoted',
      'end_alarm',
      'manual_reminder'
    )
  );

create index if not exists idx_notifications_recipient_read
  on public.notifications (recipient_user_id, is_read, created_at desc);
create index if not exists idx_notifications_task_id
  on public.notifications (task_id);

-- 2. Device Push Tokens table
create table if not exists public.user_push_tokens (
  id text primary key,
  user_id text not null references public."user"(uid) on delete cascade,
  expo_push_token text unique not null,
  platform text not null check (platform in ('android', 'ios', 'web')),
  device_name text default '',
  is_active boolean not null default true,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_push_tokens_user_active
  on public.user_push_tokens (user_id, is_active);

-- 3. Per-User Notification Preferences table
create table if not exists public.notification_preferences (
  user_id text primary key references public."user"(uid) on delete cascade,
  task_assignment boolean not null default true,
  task_updates boolean not null default true,
  task_completion boolean not null default true,
  deadline_reminders boolean not null default true,
  admin_messages boolean not null default true,
  push_notifications boolean not null default true,
  in_app_notifications boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 4. Server-Side Push Delivery Audit & Error Logs
create table if not exists public.notification_delivery_logs (
  id uuid primary key default gen_random_uuid(),
  notification_id text references public.notifications(id) on delete cascade,
  recipient_user_id text not null,
  expo_push_token text not null,
  status text not null check (status in ('queued', 'sent', 'failed', 'device_not_registered')),
  expo_ticket_id text default '',
  error_message text default '',
  attempts integer not null default 1,
  created_at timestamptz not null default now()
);

create index if not exists idx_delivery_logs_notif
  on public.notification_delivery_logs (notification_id, created_at desc);

-- Enable RLS & Realtime
alter table public.user_push_tokens enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.notification_delivery_logs enable row level security;

-- Direct OAuth / App policies for new notification tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array['user_push_tokens', 'notification_preferences', 'notification_delivery_logs']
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

-- Ensure Realtime publication includes notifications
do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then
  null;
end $$;

notify pgrst, 'reload schema';
