-- TaskTrack Logout Permission Control & Profile Photo Sync on public."user"
-- Once a user logs in on a phone/device, logout is locked until an Admin or Superadmin grants permission.

alter table public."user"
  add column if not exists logout_allowed boolean not null default false,
  add column if not exists logout_requested boolean not null default false,
  add column if not exists logout_requested_at timestamptz;
