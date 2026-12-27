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
  role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'incharge', 'employee')),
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
  role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'incharge', 'employee')),
  department VARCHAR(80) NOT NULL DEFAULT 'Operations',
  is_important BOOLEAN NOT NULL DEFAULT FALSE,
  auth_provider VARCHAR(20) NOT NULL CHECK (auth_provider IN ('password', 'google')),
  password_hash TEXT,
  salt TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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
  created_by_email VARCHAR(254) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE work_items
  DROP COLUMN IF EXISTS budget;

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
