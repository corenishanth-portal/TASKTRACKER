-- Task Tracker PostgreSQL Schema
-- Automatically applied by server/db.ts on startup, or can be run manually with psql.

CREATE TABLE IF NOT EXISTS system_bootstrap (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  admin_claimed BOOLEAN NOT NULL DEFAULT FALSE,
  first_admin_email VARCHAR(254),
  claimed_at TIMESTAMPTZ,
  home_seeded BOOLEAN NOT NULL DEFAULT FALSE
);

ALTER TABLE system_bootstrap
  ADD COLUMN IF NOT EXISTS home_seeded BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS staff_allowlist (
  email_normalized VARCHAR(254) PRIMARY KEY,
  email_display VARCHAR(254) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('super_admin', 'admin', 'lead', 'employee')),
  department VARCHAR(80) NOT NULL DEFAULT 'Operations',
  is_important BOOLEAN NOT NULL DEFAULT FALSE,
  added_by_email VARCHAR(254) NOT NULL,
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status VARCHAR(20) NOT NULL CHECK (status IN ('invited', 'active')),
  user_id VARCHAR(128)
);

CREATE TABLE IF NOT EXISTS user_accounts (
  email_normalized VARCHAR(254) PRIMARY KEY REFERENCES staff_allowlist(email_normalized) ON DELETE CASCADE,
  uid VARCHAR(128) UNIQUE NOT NULL,
  email_display VARCHAR(254) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('super_admin', 'admin', 'lead', 'employee')),
  department VARCHAR(80) NOT NULL DEFAULT 'Operations',
  is_important BOOLEAN NOT NULL DEFAULT FALSE,
  auth_provider VARCHAR(20) NOT NULL CHECK (auth_provider IN ('password', 'google')),
  password_hash TEXT,
  salt TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
DECLARE
  rec RECORD;
BEGIN
  FOR rec IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'staff_allowlist'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%role%'
  LOOP
    EXECUTE format('ALTER TABLE staff_allowlist DROP CONSTRAINT IF EXISTS %I', rec.conname);
  END LOOP;

  FOR rec IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'user_accounts'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%role%'
  LOOP
    EXECUTE format('ALTER TABLE user_accounts DROP CONSTRAINT IF EXISTS %I', rec.conname);
  END LOOP;
END $$;

UPDATE staff_allowlist SET role = 'lead' WHERE role = 'incharge';
UPDATE user_accounts SET role = 'lead' WHERE role = 'incharge';

UPDATE staff_allowlist
SET role = 'super_admin'
WHERE email_normalized = (SELECT first_admin_email FROM system_bootstrap WHERE id = 1);

UPDATE user_accounts
SET role = 'super_admin'
WHERE email_normalized = (SELECT first_admin_email FROM system_bootstrap WHERE id = 1);

ALTER TABLE staff_allowlist
  ADD CONSTRAINT staff_allowlist_role_check
  CHECK (role IN ('super_admin', 'admin', 'lead', 'employee'));

ALTER TABLE user_accounts
  ADD CONSTRAINT user_accounts_role_check
  CHECK (role IN ('super_admin', 'admin', 'lead', 'employee'));

CREATE TABLE IF NOT EXISTS work_titles (
  id TEXT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  accent VARCHAR(24) NOT NULL DEFAULT 'cyan' CHECK (accent IN ('cyan', 'indigo', 'emerald', 'amber')),
  created_by_email VARCHAR(254) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS work_items (
  id TEXT PRIMARY KEY,
  title_id TEXT NOT NULL REFERENCES work_titles(id) ON DELETE CASCADE,
  work_name VARCHAR(140) NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
  priority VARCHAR(20) NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  assigned_to_email VARCHAR(254),
  due_date VARCHAR(32),
  start_at TIMESTAMPTZ,
  due_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  auto_complete BOOLEAN NOT NULL DEFAULT FALSE,
  created_by_email VARCHAR(254) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE work_items
  DROP COLUMN IF EXISTS budget;

ALTER TABLE work_items
  ADD COLUMN IF NOT EXISTS start_at TIMESTAMPTZ;

ALTER TABLE work_items
  ADD COLUMN IF NOT EXISTS due_at TIMESTAMPTZ;

ALTER TABLE work_items
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

ALTER TABLE work_items
  ADD COLUMN IF NOT EXISTS auto_complete BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS teams (
  id TEXT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  department VARCHAR(80) NOT NULL DEFAULT 'Operations',
  description TEXT NOT NULL DEFAULT '',
  team_lead_email VARCHAR(254) NOT NULL REFERENCES staff_allowlist(email_normalized) ON DELETE RESTRICT,
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'on_hold')),
  accent VARCHAR(24) NOT NULL DEFAULT 'cyan' CHECK (accent IN ('cyan', 'indigo', 'emerald', 'amber')),
  created_by_email VARCHAR(254) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS team_members (
  team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  staff_email VARCHAR(254) NOT NULL REFERENCES staff_allowlist(email_normalized) ON DELETE CASCADE,
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (team_id, staff_email)
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id TEXT PRIMARY KEY,
  category VARCHAR(24) NOT NULL CHECK (category IN ('work', 'title', 'team', 'staff', 'auth')),
  action VARCHAR(64) NOT NULL,
  summary TEXT NOT NULL,
  entity_type VARCHAR(32) NOT NULL,
  entity_id TEXT,
  entity_name VARCHAR(160),
  actor_email VARCHAR(254) NOT NULL,
  actor_name VARCHAR(120) NOT NULL DEFAULT '',
  actor_role VARCHAR(20) NOT NULL DEFAULT 'employee',
  target_email VARCHAR(254),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at
  ON activity_logs (created_at DESC);
