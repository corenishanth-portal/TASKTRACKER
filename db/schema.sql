-- Task Tracker PostgreSQL Schema
-- Automatically applied by server/db.ts on startup, or can be run manually with psql.

CREATE TABLE IF NOT EXISTS system_bootstrap (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  admin_claimed BOOLEAN NOT NULL DEFAULT FALSE,
  first_admin_email VARCHAR(254),
  claimed_at TIMESTAMPTZ
);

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
