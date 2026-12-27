import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { Pool, type PoolClient, type PoolConfig } from 'pg';
import {
  type AuthProvider,
  type StaffAllowlistEntry,
  type SystemBootstrapState,
  type TaskTrackerAuthState,
  type UserAccount,
  type UserRole,
  USER_ROLE_LABELS,
  canManageWorkspaceRole,
  createEmptyAuthState,
  isSuperAdmin,
  isTopAdminRole,
  isValidEmail,
  normalizeEmail,
  normalizeUserRole,
  validatePasswordStrength,
} from '../src/core/authEngine.ts';
import {
  type HomeWorkspaceState,
  type TitleAccent,
  type WorkItem,
  type WorkPriority,
  type WorkStatus,
  type WorkTitle,
  evaluateWorkTiming,
} from '../src/core/workTypes.ts';
import {
  type TeamFormInput,
  type WorkTeam,
  validateTeamInput,
} from '../src/core/teamTypes.ts';
import type { ActivityCategory, ActivityLogEntry } from '../src/core/activityTypes.ts';
import {
  generateSaltHex,
  hashPasswordWithSalt,
  verifyPasswordWithSalt,
} from './session.ts';

const SUPER_ADMIN_EMAIL = 'nishanthv041@gmail.com';
const SUPER_ADMIN_NAME = 'Nishanth';
const SUPER_ADMIN_SALT = '99d4ebbaf9ca2c36f4fc4c405b58929f';
const SUPER_ADMIN_PASSWORD_HASH = 'e965857be2f78318d4a84b2e3bb97ed7640a69b01d69aea71bdfc6c3e11b1188';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const SCHEMA_SQL = `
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
`;

let pool: Pool | null = null;
let lastDbError: string | null = null;
let dbReady = false;
let initInFlight: Promise<{ ok: boolean; error?: string }> | null = null;

function isLocalHost(hostname: string): boolean {
  const normalized = hostname.toLowerCase();
  return normalized === 'localhost' || normalized === '127.0.0.1' || normalized === '::1';
}

function getTargetEndpoint(): string {
  const rawUrl = process.env.DATABASE_URL?.trim();
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      const port = parsed.port || '5432';
      return `${parsed.hostname}:${port}`;
    } catch {
      return 'configured DATABASE_URL';
    }
  }
  return `${process.env.PGHOST || 'localhost'}:${process.env.PGPORT || 5432}`;
}

function buildPoolConfig(overrideDatabase?: string): PoolConfig {
  const rawUrl = process.env.DATABASE_URL?.trim();
  if (rawUrl) {
    const parsed = new URL(rawUrl);
    if (overrideDatabase) {
      parsed.pathname = `/${overrideDatabase}`;
    }
    const sslMode = parsed.searchParams.get('sslmode');
    const needsRemoteSsl =
      !isLocalHost(parsed.hostname) ||
      sslMode === 'require' ||
      sslMode === 'verify-ca' ||
      sslMode === 'verify-full' ||
      process.env.DATABASE_SSL === 'true';

    if (needsRemoteSsl) {
      parsed.searchParams.delete('sslmode');
    }

    return {
      connectionString: parsed.toString(),
      max: 5,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 8000,
      ...(needsRemoteSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    };
  }
  const host = process.env.PGHOST || 'localhost';
  const needsRemoteSsl = !isLocalHost(host) || process.env.DATABASE_SSL === 'true';
  return {
    host,
    port: Number(process.env.PGPORT || 5432),
    user: process.env.PGUSER || 'postgres',
    password: process.env.PGPASSWORD || '',
    database: overrideDatabase || process.env.PGDATABASE || 'task_tracker',
    max: 5,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 8000,
    ...(needsRemoteSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  };
}

function getTargetDatabaseName(): string {
  const rawUrl = process.env.DATABASE_URL?.trim();
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      const name = parsed.pathname.replace(/^\/+/, '');
      if (name) return decodeURIComponent(name);
    } catch {
      // fall through
    }
  }
  return process.env.PGDATABASE || 'task_tracker';
}

function formatDbError(err: unknown): string {
  const pgErr = err as { code?: string; message?: string };
  const endpoint = getTargetEndpoint();
  if (pgErr?.code === 'ECONNREFUSED') {
    return `Cannot connect to PostgreSQL at ${endpoint}. Ensure the database is running and verify DATABASE_URL in .env.local.`;
  }
  if (pgErr?.code === 'ENETUNREACH' || pgErr?.code === 'EHOSTUNREACH') {
    return `Network unreachable for ${endpoint}. If using Supabase on an IPv4 network, copy the Session Pooler URI (pooler.supabase.com) instead of the IPv6 Direct URI.`;
  }
  if (pgErr?.code === 'ENOTFOUND') {
    if (/\.supabase\.co(:|$)/i.test(endpoint)) {
      return `Cannot resolve ${endpoint} (Supabase Direct host requires IPv6). In Supabase Connect, switch Method to "Session pooler" (*.pooler.supabase.com:5432) and paste that URI into .env.local.`;
    }
    return `Database host not found (${endpoint}). Check DATABASE_URL in .env.local.`;
  }
  if (pgErr?.code === '28P01' || pgErr?.code === '28000') {
    return 'PostgreSQL authentication failed. Check your database username and password in .env.local (DATABASE_URL).';
  }
  if (pgErr?.code === '3D000') {
    return `Database "${getTargetDatabaseName()}" does not exist in PostgreSQL.`;
  }
  return pgErr?.message || 'Unable to connect to PostgreSQL.';
}

async function createDatabaseIfMissing(): Promise<void> {
  const targetDb = getTargetDatabaseName();
  if (!/^[a-zA-Z0-9_]+$/.test(targetDb)) {
    throw new Error(`Invalid database name "${targetDb}". Use letters, numbers, and underscores only.`);
  }
  const adminPool = new Pool(buildPoolConfig('postgres'));
  try {
    const existing = await adminPool.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [targetDb],
    );
    if (existing.rowCount === 0) {
      await adminPool.query(`CREATE DATABASE "${targetDb}"`);
    }
  } finally {
    await adminPool.end();
  }
}

async function applySchema(client: PoolClient): Promise<void> {
  const schemaPath = path.resolve(process.cwd(), 'db', 'schema.sql');
  const sql = fs.existsSync(schemaPath) ? fs.readFileSync(schemaPath, 'utf8') : SCHEMA_SQL;
  await client.query(sql);
}

async function seedSuperAdmin(client: PoolClient): Promise<void> {
  const emailKey = normalizeEmail(SUPER_ADMIN_EMAIL);
  const uid = `usr_${emailKey.replace(/[^a-z0-9]/g, '_')}`;

  await client.query('BEGIN');
  try {
    await client.query(
      `INSERT INTO system_bootstrap (id, admin_claimed, first_admin_email, claimed_at)
       VALUES (1, TRUE, $1, NOW())
       ON CONFLICT (id) DO UPDATE
       SET admin_claimed = TRUE,
           first_admin_email = $1,
           claimed_at = COALESCE(system_bootstrap.claimed_at, NOW())`,
      [emailKey],
    );

    await client.query(
      `INSERT INTO staff_allowlist (
         email_normalized, email_display, role, department, is_important, added_by_email, status, user_id
       ) VALUES ($1, $2, 'super_admin', 'Executive Management', TRUE, $1, 'active', $3)
       ON CONFLICT (email_normalized) DO UPDATE
       SET role = 'super_admin',
           is_important = TRUE,
           status = 'active',
           user_id = COALESCE(staff_allowlist.user_id, EXCLUDED.user_id)`,
      [emailKey, SUPER_ADMIN_EMAIL, uid],
    );

    await client.query(
      `INSERT INTO user_accounts (
         email_normalized, uid, email_display, full_name, role, department, is_important,
         auth_provider, password_hash, salt
       ) VALUES ($1, $2, $3, $4, 'super_admin', 'Executive Management', TRUE, 'password', $5, $6)
       ON CONFLICT (email_normalized) DO UPDATE
       SET role = 'super_admin',
           is_important = TRUE,
           password_hash = COALESCE(user_accounts.password_hash, EXCLUDED.password_hash),
           salt = COALESCE(user_accounts.salt, EXCLUDED.salt)`,
      [emailKey, uid, SUPER_ADMIN_EMAIL, SUPER_ADMIN_NAME, SUPER_ADMIN_PASSWORD_HASH, SUPER_ADMIN_SALT],
    );

    const bootSeedRes = await client.query<{ home_seeded: boolean }>(
      'SELECT home_seeded FROM system_bootstrap WHERE id = 1',
    );
    if (!bootSeedRes.rows[0]?.home_seeded) {
      const existingTitles = await client.query<{ count: string }>(
        'SELECT COUNT(*)::text AS count FROM work_titles',
      );
      if (Number(existingTitles.rows[0]?.count || 0) === 0) {
        await client.query(
          `INSERT INTO work_titles (id, name, description, accent, created_by_email)
           VALUES
             ('title_operations', 'Operations & Delivery', 'Daily tasks, site progress, and execution tracking', 'cyan', $1),
             ('title_milestones', 'Team Milestones', 'Project checkpoints, coordination, and delivery reviews', 'indigo', $1)
           ON CONFLICT (id) DO NOTHING`,
          [emailKey],
        );
    await client.query(
      `INSERT INTO work_items (
         id, title_id, work_name, details, status, priority, assigned_to_email, start_at, due_at, due_date, created_by_email
       ) VALUES
         ('work_starter_1', 'title_operations', 'Staff Roster & Role Setup', 'Review allowlist roles for Leads and Employees.', 'in_progress', 'high', $1, NOW(), NOW() + INTERVAL '1 day', TO_CHAR(NOW() + INTERVAL '1 day', 'YYYY-MM-DD'), $1),
         ('work_starter_2', 'title_milestones', 'Q1 Delivery Plan', 'Confirm initial project milestone schedule and team responsibilities.', 'pending', 'medium', $1, NULL, NOW() + INTERVAL '3 days', TO_CHAR(NOW() + INTERVAL '3 days', 'YYYY-MM-DD'), $1)
       ON CONFLICT (id) DO NOTHING`,
      [emailKey],
    );
      }
      await client.query('UPDATE system_bootstrap SET home_seeded = TRUE WHERE id = 1');
    } else {
      await client.query(
        `UPDATE work_titles
         SET name = 'Team Milestones',
             description = 'Project checkpoints, coordination, and delivery reviews'
         WHERE id = 'title_budgets' AND name = 'Budgets & Milestones'`,
      );
      await client.query(
        `UPDATE work_items
         SET work_name = 'Q1 Delivery Plan',
             details = 'Confirm initial project milestone schedule and team responsibilities.'
         WHERE id = 'work_starter_2' AND work_name = 'Q1 Resource Budget Plan'`,
      );
    }

    const existingLogs = await client.query<{ count: string }>(
      'SELECT COUNT(*)::text AS count FROM activity_logs',
    );
    if (Number(existingLogs.rows[0]?.count || 0) === 0) {
      await client.query(
        `INSERT INTO activity_logs (
           id, category, action, summary, entity_type, entity_id, entity_name, actor_email, actor_name, actor_role
         ) VALUES (
           $1, 'staff', 'workspace_initialized', 'Database activity stream connected for Super Admin, Admin, Lead, and Employee tiers.',
           'system', 'bootstrap', 'Task Tracker', $2, $3, 'super_admin'
         )`,
        [`act_${crypto.randomUUID().slice(0, 12)}`, emailKey, SUPER_ADMIN_NAME],
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
}

export async function initDatabase(): Promise<{ ok: boolean; error?: string }> {
  if (initInFlight) {
    return initInFlight;
  }

  initInFlight = (async () => {
    try {
      if (!process.env.VERCEL && fs.existsSync('.env.local')) {
        dotenv.config({ path: '.env.local', override: true });
      }
      if (!process.env.VERCEL && fs.existsSync('.env')) {
        dotenv.config({ override: false });
      }

      const rawUrl = process.env.DATABASE_URL?.trim();
      if (process.env.VERCEL && !rawUrl && !process.env.PGHOST?.trim()) {
        dbReady = false;
        lastDbError =
          'DATABASE_URL is not set in Vercel Environment Variables. Add DATABASE_URL in Vercel Project Settings → Environment Variables and redeploy.';
        return { ok: false, error: lastDbError };
      }

      if (rawUrl) {
        if (rawUrl.includes('YOUR_DATABASE_PASSWORD') || rawUrl.includes('YOUR_POSTGRES_PASSWORD')) {
          dbReady = false;
          lastDbError =
            'Replace YOUR_DATABASE_PASSWORD in .env.local with your Supabase database password, save the file, and click Retry.';
          return { ok: false, error: lastDbError };
        }
        let parsed: URL;
        try {
          parsed = new URL(rawUrl);
        } catch {
          dbReady = false;
          lastDbError =
            'Invalid DATABASE_URL in .env.local. Expected format: postgresql://user:password@host:5432/postgres';
          return { ok: false, error: lastDbError };
        }
        if (!/^postgres(ql)?:$/.test(parsed.protocol) || !parsed.hostname) {
          dbReady = false;
          lastDbError =
            'Invalid DATABASE_URL in .env.local. It must start with postgresql:// (for example: DATABASE_URL="postgresql://...")';
          return { ok: false, error: lastDbError };
        }
      }

      if (pool) {
        await pool.end();
        pool = null;
      }

      pool = new Pool(buildPoolConfig());
      let client: PoolClient;
      try {
        client = await pool.connect();
      } catch (err) {
        const pgErr = err as { code?: string };
        if (pgErr?.code === '3D000') {
          await pool.end().catch(() => {});
          pool = null;
          await createDatabaseIfMissing();
          pool = new Pool(buildPoolConfig());
          client = await pool.connect();
        } else {
          throw err;
        }
      }

      try {
        await applySchema(client);
        await seedSuperAdmin(client);
      } finally {
        client.release();
      }
      dbReady = true;
      lastDbError = null;
      return { ok: true };
    } catch (err) {
      dbReady = false;
      lastDbError = formatDbError(err);
      if (pool) {
        await pool.end().catch(() => {});
        pool = null;
      }
      return { ok: false, error: lastDbError };
    } finally {
      initInFlight = null;
    }
  })();

  return initInFlight;
}

export function getDatabaseHealth(): { ok: boolean; database: string; error?: string } {
  return {
    ok: dbReady && pool !== null,
    database: getTargetDatabaseName(),
    ...(lastDbError ? { error: lastDbError } : {}),
  };
}

async function getPool(): Promise<Pool> {
  if (!dbReady || !pool) {
    const result = await initDatabase();
    if (!result.ok || !pool) {
      throw new HttpError(503, result.error || 'PostgreSQL database is unavailable.');
    }
  }
  return pool;
}

async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const activePool = await getPool();
  const client = await activePool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

function toIso(val: Date | string | null | undefined): string {
  if (!val) return new Date().toISOString();
  return val instanceof Date ? val.toISOString() : new Date(val).toISOString();
}

export async function readAuthStateSnapshot(sessionEmail: string | null): Promise<TaskTrackerAuthState> {
  const activePool = await getPool();
  const bootRes = await activePool.query<{
    admin_claimed: boolean;
    first_admin_email: string | null;
    claimed_at: Date | null;
  }>('SELECT admin_claimed, first_admin_email, claimed_at FROM system_bootstrap WHERE id = 1');

  const bootRow = bootRes.rows[0];
  const bootstrap: SystemBootstrapState = bootRow
    ? {
        adminClaimed: Boolean(bootRow.admin_claimed),
        firstAdminEmail: bootRow.first_admin_email,
        claimedAt: bootRow.claimed_at ? toIso(bootRow.claimed_at) : null,
      }
    : createEmptyAuthState().bootstrap;

  if (!sessionEmail) {
    return {
      bootstrap,
      allowlist: {},
      accounts: {},
      currentUserEmail: null,
    };
  }

  const normalizedSession = normalizeEmail(sessionEmail);
  const currentRes = await activePool.query<{
    uid: string;
    email_normalized: string;
    email_display: string;
    full_name: string;
    role: UserRole;
    department: string;
    is_important: boolean;
    auth_provider: AuthProvider;
    created_at: Date;
    last_login_at: Date;
  }>(
    `SELECT uid, email_normalized, email_display, full_name, role, department, is_important,
            auth_provider, created_at, last_login_at
     FROM user_accounts
     WHERE email_normalized = $1`,
    [normalizedSession],
  );

  const caller = currentRes.rows[0];
  if (!caller) {
    return {
      bootstrap,
      allowlist: {},
      accounts: {},
      currentUserEmail: null,
    };
  }

  // Admins see the full directory; Incharges/Employees see active roster summary + their own profile.
  const allowlistRes = await activePool.query<{
    email_normalized: string;
    email_display: string;
    role: UserRole;
    department: string;
    is_important: boolean;
    added_by_email: string;
    added_at: Date;
    status: 'invited' | 'active';
    user_id: string | null;
  }>(
    `SELECT email_normalized, email_display, role, department, is_important,
            added_by_email, added_at, status, user_id
     FROM staff_allowlist`,
  );

  const accountsRes = await activePool.query<{
    uid: string;
    email_normalized: string;
    email_display: string;
    full_name: string;
    role: UserRole;
    department: string;
    is_important: boolean;
    auth_provider: AuthProvider;
    created_at: Date;
    last_login_at: Date;
  }>(
    `SELECT uid, email_normalized, email_display, full_name, role, department, is_important,
            auth_provider, created_at, last_login_at
     FROM user_accounts`,
  );

  const allowlist: Record<string, StaffAllowlistEntry> = {};
  for (const row of allowlistRes.rows) {
    allowlist[row.email_normalized] = {
      emailNormalized: row.email_normalized,
      emailDisplay: row.email_display,
      role: row.role,
      department: row.department,
      isImportant: row.is_important,
      addedByEmail: row.added_by_email,
      addedAt: toIso(row.added_at),
      status: row.status,
      ...(row.user_id ? { userId: row.user_id } : {}),
    };
  }

  const accounts: Record<string, UserAccount> = {};
  for (const row of accountsRes.rows) {
    accounts[row.email_normalized] = {
      uid: row.uid,
      emailNormalized: row.email_normalized,
      emailDisplay: row.email_display,
      fullName: row.full_name,
      role: row.role,
      department: row.department,
      isImportant: row.is_important,
      authProvider: row.auth_provider,
      createdAt: toIso(row.created_at),
      lastLoginAt: toIso(row.last_login_at),
    };
  }

  return {
    bootstrap,
    allowlist,
    accounts,
    currentUserEmail: caller.email_normalized,
  };
}

export async function dbSignInWithPassword(email: string, password: string): Promise<string> {
  const normalized = normalizeEmail(email);
  if (!isValidEmail(normalized)) {
    throw new HttpError(400, 'Enter a valid email address.');
  }

  return withTransaction(async (client) => {
    const accountRes = await client.query<{
      email_normalized: string;
      auth_provider: AuthProvider;
      password_hash: string | null;
      salt: string | null;
    }>(
      `SELECT email_normalized, auth_provider, password_hash, salt
       FROM user_accounts
       WHERE email_normalized = $1`,
      [normalized],
    );

    const account = accountRes.rows[0];
    if (!account) {
      const inviteRes = await client.query(
        'SELECT 1 FROM staff_allowlist WHERE email_normalized = $1',
        [normalized],
      );
      if ((inviteRes.rowCount ?? 0) > 0) {
        throw new HttpError(
          401,
          'Your email is authorized, but your account is not created yet. Switch to Create account.',
        );
      }
      throw new HttpError(401, 'No account found for this email address.');
    }

    if (account.auth_provider === 'google' && !account.password_hash) {
      throw new HttpError(
        400,
        'This account uses Google sign-in. Continue with Google or reset your password.',
      );
    }

    if (!account.password_hash || !account.salt || !verifyPasswordWithSalt(password, account.salt, account.password_hash)) {
      throw new HttpError(401, 'Incorrect password. Please try again or reset your password.');
    }

    await client.query(
      'UPDATE user_accounts SET last_login_at = NOW() WHERE email_normalized = $1',
      [normalized],
    );
    await recordActivity(client, {
      category: 'auth',
      action: 'user_signed_in',
      summary: `${normalized} signed in with password.`,
      entityType: 'user_account',
      entityId: normalized,
      entityName: normalized,
      actorEmail: normalized,
    });
    return normalized;
  });
}

export async function dbCreateAuthorizedAccount(input: {
  email: string;
  fullName: string;
  password: string;
}): Promise<string> {
  const normalized = normalizeEmail(input.email);
  if (!isValidEmail(normalized)) {
    throw new HttpError(400, 'Enter a valid email address.');
  }
  const fullName = input.fullName.trim();
  if (fullName.length < 2) {
    throw new HttpError(400, 'Enter your full name (at least 2 characters).');
  }
  const strength = validatePasswordStrength(input.password);
  if (!strength.valid) {
    throw new HttpError(400, strength.reason ?? 'Password is too weak.');
  }

  return withTransaction(async (client) => {
    const existingRes = await client.query(
      'SELECT 1 FROM user_accounts WHERE email_normalized = $1',
      [normalized],
    );
    if ((existingRes.rowCount ?? 0) > 0) {
      throw new HttpError(409, 'An account already exists for this email. Switch to Sign in.');
    }

    const allowRes = await client.query<{
      email_normalized: string;
      email_display: string;
      role: UserRole;
      department: string;
      is_important: boolean;
    }>(
      `SELECT email_normalized, email_display, role, department, is_important
       FROM staff_allowlist
       WHERE email_normalized = $1`,
      [normalized],
    );
    const entry = allowRes.rows[0];
    if (!entry) {
      throw new HttpError(
        403,
        'This email has not been authorized by an Admin. Ask your Admin to add it first.',
      );
    }

    const uid = `usr_${normalized.replace(/[^a-z0-9]/g, '_')}`;
    const salt = generateSaltHex();
    const passwordHash = hashPasswordWithSalt(input.password, salt);

    await client.query(
      `INSERT INTO user_accounts (
         email_normalized, uid, email_display, full_name, role, department, is_important,
         auth_provider, password_hash, salt
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'password', $8, $9)`,
      [
        normalized,
        uid,
        entry.email_display,
        fullName,
        entry.role,
        entry.department,
        entry.is_important,
        passwordHash,
        salt,
      ],
    );

    await client.query(
      `UPDATE staff_allowlist
       SET status = 'active', user_id = $2
       WHERE email_normalized = $1`,
      [normalized, uid],
    );

    await recordActivity(client, {
      category: 'auth',
      action: 'account_created',
      summary: `${fullName} (${normalized}) activated ${USER_ROLE_LABELS[entry.role]} account.`,
      entityType: 'user_account',
      entityId: uid,
      entityName: fullName,
      actorEmail: normalized,
      actorName: fullName,
      actorRole: entry.role,
    });

    return normalized;
  });
}

export async function dbGoogleAuth(email: string, fullName: string): Promise<string> {
  const normalized = normalizeEmail(email);
  if (!isValidEmail(normalized)) {
    throw new HttpError(400, 'Enter a valid Google email address.');
  }

  return withTransaction(async (client) => {
    const existingRes = await client.query(
      'SELECT 1 FROM user_accounts WHERE email_normalized = $1',
      [normalized],
    );
    if ((existingRes.rowCount ?? 0) > 0) {
      await client.query(
        'UPDATE user_accounts SET last_login_at = NOW() WHERE email_normalized = $1',
        [normalized],
      );
      await recordActivity(client, {
        category: 'auth',
        action: 'user_signed_in',
        summary: `${normalized} signed in with Google.`,
        entityType: 'user_account',
        entityId: normalized,
        entityName: normalized,
        actorEmail: normalized,
      });
      return normalized;
    }

    const allowRes = await client.query<{
      email_display: string;
      role: UserRole;
      department: string;
      is_important: boolean;
    }>(
      `SELECT email_display, role, department, is_important
       FROM staff_allowlist
       WHERE email_normalized = $1`,
      [normalized],
    );
    const entry = allowRes.rows[0];
    if (!entry) {
      throw new HttpError(
        403,
        'This email has not been authorized by a Super Admin or Admin. Ask them to add it first.',
      );
    }

    const uid = `usr_${normalized.replace(/[^a-z0-9]/g, '_')}`;
    const displayName = fullName.trim() || normalized.split('@')[0];

    await client.query(
      `INSERT INTO user_accounts (
         email_normalized, uid, email_display, full_name, role, department, is_important,
         auth_provider
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'google')`,
      [normalized, uid, entry.email_display, displayName, entry.role, entry.department, entry.is_important],
    );

    await client.query(
      `UPDATE staff_allowlist
       SET status = 'active', user_id = $2
       WHERE email_normalized = $1`,
      [normalized, uid],
    );

    await recordActivity(client, {
      category: 'auth',
      action: 'account_created',
      summary: `${displayName} (${normalized}) joined via Google as ${USER_ROLE_LABELS[entry.role]}.`,
      entityType: 'user_account',
      entityId: uid,
      entityName: displayName,
      actorEmail: normalized,
      actorName: displayName,
      actorRole: entry.role,
    });

    return normalized;
  });
}

export async function dbResetPassword(email: string, newPassword: string): Promise<void> {
  const normalized = normalizeEmail(email);
  if (!isValidEmail(normalized)) {
    throw new HttpError(400, 'Enter a valid email address.');
  }
  const strength = validatePasswordStrength(newPassword);
  if (!strength.valid) {
    throw new HttpError(400, strength.reason ?? 'Password is too weak.');
  }

  await withTransaction(async (client) => {
    const salt = generateSaltHex();
    const hash = hashPasswordWithSalt(newPassword, salt);
    const updated = await client.query(
      `UPDATE user_accounts
       SET auth_provider = 'password', password_hash = $2, salt = $3
       WHERE email_normalized = $1`,
      [normalized, hash, salt],
    );
    if ((updated.rowCount ?? 0) === 0) {
      throw new HttpError(404, 'No active account found for that email address.');
    }
    await recordActivity(client, {
      category: 'auth',
      action: 'password_reset',
      summary: `Password updated for ${normalized}.`,
      entityType: 'user_account',
      entityId: normalized,
      entityName: normalized,
      actorEmail: normalized,
    });
  });
}

export async function dbClaimFirstAdmin(input: {
  email: string;
  fullName: string;
  password: string;
}): Promise<string> {
  const normalized = normalizeEmail(input.email);
  if (!isValidEmail(normalized)) {
    throw new HttpError(400, 'Enter a valid work email address.');
  }
  const fullName = input.fullName.trim();
  if (fullName.length < 2) {
    throw new HttpError(400, 'Enter your full name (at least 2 characters).');
  }
  const strength = validatePasswordStrength(input.password);
  if (!strength.valid) {
    throw new HttpError(400, strength.reason ?? 'Password is too weak.');
  }

  return withTransaction(async (client) => {
    const bootRes = await client.query<{ admin_claimed: boolean }>(
      'SELECT admin_claimed FROM system_bootstrap WHERE id = 1 FOR UPDATE',
    );
    if (bootRes.rows[0]?.admin_claimed) {
      throw new HttpError(
        409,
        'First admin setup is already locked. Ask an existing Admin to authorize your email.',
      );
    }

    const uid = `usr_${normalized.replace(/[^a-z0-9]/g, '_')}`;
    const salt = generateSaltHex();
    const hash = hashPasswordWithSalt(input.password, salt);

    await client.query(
      `INSERT INTO system_bootstrap (id, admin_claimed, first_admin_email, claimed_at)
       VALUES (1, TRUE, $1, NOW())
       ON CONFLICT (id) DO UPDATE
       SET admin_claimed = TRUE, first_admin_email = $1, claimed_at = NOW()`,
      [normalized],
    );

    await client.query(
      `INSERT INTO staff_allowlist (
         email_normalized, email_display, role, department, is_important, added_by_email, status, user_id
       ) VALUES ($1, $2, 'super_admin', 'Executive Management', TRUE, $1, 'active', $3)`,
      [normalized, input.email.trim(), uid],
    );

    await client.query(
      `INSERT INTO user_accounts (
         email_normalized, uid, email_display, full_name, role, department, is_important,
         auth_provider, password_hash, salt
       ) VALUES ($1, $2, $3, $4, 'super_admin', 'Executive Management', TRUE, 'password', $5, $6)`,
      [normalized, uid, input.email.trim(), fullName, hash, salt],
    );

    await recordActivity(client, {
      category: 'auth',
      action: 'first_admin_claimed',
      summary: `${fullName} (${normalized}) claimed the Super Admin lock.`,
      entityType: 'user_account',
      entityId: uid,
      entityName: fullName,
      actorEmail: normalized,
      actorName: fullName,
      actorRole: 'super_admin',
    });

    return normalized;
  });
}

async function recordActivity(
  client: PoolClient,
  input: {
    category: ActivityCategory;
    action: string;
    summary: string;
    entityType: string;
    entityId?: string | null;
    entityName?: string | null;
    actorEmail: string;
    actorName?: string;
    actorRole?: string;
    targetEmail?: string | null;
  },
): Promise<void> {
  let actorName = input.actorName ?? '';
  let actorRole = input.actorRole ?? '';

  if ((!actorName || !actorRole) && input.actorEmail && input.actorEmail !== 'system') {
    const res = await client.query<{ full_name: string; role: string }>(
      'SELECT full_name, role FROM user_accounts WHERE email_normalized = $1',
      [normalizeEmail(input.actorEmail)],
    );
    const row = res.rows[0];
    if (row) {
      actorName = actorName || row.full_name;
      actorRole = actorRole || row.role;
    }
  }

  await client.query(
    `INSERT INTO activity_logs (
       id, category, action, summary, entity_type, entity_id, entity_name,
       actor_email, actor_name, actor_role, target_email
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      `act_${crypto.randomUUID().slice(0, 12)}`,
      input.category,
      input.action,
      input.summary.slice(0, 400),
      input.entityType,
      input.entityId ?? null,
      input.entityName ? input.entityName.slice(0, 160) : null,
      input.actorEmail,
      (actorName || input.actorEmail).slice(0, 120),
      actorRole || 'employee',
      input.targetEmail ? normalizeEmail(input.targetEmail) : null,
    ],
  );
}

async function syncTimedWorkCompletions(client: PoolClient): Promise<void> {
  const completedRes = await client.query<{
    id: string;
    work_name: string;
    due_at: Date;
    assigned_to_email: string | null;
  }>(
    `UPDATE work_items
     SET status = 'completed',
         completed_at = COALESCE(completed_at, due_at, NOW()),
         updated_at = NOW()
     WHERE auto_complete = TRUE
       AND status <> 'completed'
       AND due_at IS NOT NULL
       AND due_at <= NOW()
     RETURNING id, work_name, due_at, assigned_to_email`,
  );

  for (const row of completedRes.rows) {
    await recordActivity(client, {
      category: 'work',
      action: 'work_auto_completed',
      summary: `Completed automatically at scheduled timing: "${row.work_name}".`,
      entityType: 'work_item',
      entityId: row.id,
      entityName: row.work_name,
      actorEmail: 'system',
      actorName: 'Timing Engine',
      actorRole: 'super_admin',
      targetEmail: row.assigned_to_email,
    });
  }
}

async function assertCallerIsAdmin(
  client: PoolClient,
  actorEmail: string | null,
): Promise<{ email: string; role: UserRole }> {
  if (!actorEmail) {
    throw new HttpError(401, 'Sign in required.');
  }
  const normalized = normalizeEmail(actorEmail);
  const res = await client.query<{ role: UserRole }>(
    'SELECT role FROM user_accounts WHERE email_normalized = $1',
    [normalized],
  );
  const row = res.rows[0];
  if (!row || !isTopAdminRole(row.role)) {
    throw new HttpError(403, 'Only a Super Admin or Admin can perform this action.');
  }
  return { email: normalized, role: row.role };
}

export async function dbAuthorizeStaff(
  actorEmail: string | null,
  input: { email: string; role: UserRole; department: string; isImportant: boolean },
): Promise<void> {
  const targetKey = normalizeEmail(input.email);
  if (!isValidEmail(targetKey)) {
    throw new HttpError(400, 'Enter a valid staff email address.');
  }
  const parsedRole = normalizeUserRole(input.role);
  if (!parsedRole) {
    throw new HttpError(400, 'Invalid role.');
  }
  const department = input.department.trim() || 'Operations';

  await withTransaction(async (client) => {
    const actor = await assertCallerIsAdmin(client, actorEmail);
    const bootRes = await client.query<{ first_admin_email: string | null }>(
      'SELECT first_admin_email FROM system_bootstrap WHERE id = 1',
    );
    const firstAdmin = bootRes.rows[0]?.first_admin_email;
    const isTargetSuperAdmin = Boolean(firstAdmin && normalizeEmail(firstAdmin) === targetKey);

    if (parsedRole === 'super_admin' && !isTargetSuperAdmin) {
      throw new HttpError(400, 'Only the bootstrapped Super Admin holds the Super Admin role.');
    }
    if (isTargetSuperAdmin && parsedRole !== 'super_admin') {
      throw new HttpError(400, 'Cannot demote the Super Admin account.');
    }

    const accountRes = await client.query<{ uid: string; role: UserRole }>(
      'SELECT uid, role FROM user_accounts WHERE email_normalized = $1',
      [targetKey],
    );
    const existingAccount = accountRes.rows[0];

    if (existingAccount && isTopAdminRole(existingAccount.role) && !isTopAdminRole(parsedRole)) {
      const countRes = await client.query<{ count: string }>(
        "SELECT COUNT(*)::text AS count FROM user_accounts WHERE role IN ('super_admin', 'admin')",
      );
      if (Number(countRes.rows[0]?.count || 0) <= 1) {
        throw new HttpError(400, 'Cannot demote the sole remaining Admin account.');
      }
    }

    await client.query(
      `INSERT INTO staff_allowlist (
         email_normalized, email_display, role, department, is_important, added_by_email, status, user_id
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (email_normalized) DO UPDATE
       SET email_display = EXCLUDED.email_display,
           role = EXCLUDED.role,
           department = EXCLUDED.department,
           is_important = EXCLUDED.is_important`,
      [
        targetKey,
        input.email.trim(),
        parsedRole,
        department,
        Boolean(input.isImportant),
        actor.email,
        existingAccount ? 'active' : 'invited',
        existingAccount?.uid ?? null,
      ],
    );

    if (existingAccount) {
      await client.query(
        `UPDATE user_accounts
         SET role = $2, department = $3, is_important = $4
         WHERE email_normalized = $1`,
        [targetKey, parsedRole, department, Boolean(input.isImportant)],
      );
    }

    await recordActivity(client, {
      category: 'staff',
      action: 'staff_authorized',
      summary: `Authorized ${input.email.trim()} as ${USER_ROLE_LABELS[parsedRole]} (${department}).`,
      entityType: 'staff',
      entityId: targetKey,
      entityName: input.email.trim(),
      actorEmail: actor.email,
      actorRole: actor.role,
      targetEmail: targetKey,
    });
  });
}

export async function dbUpdateStaffMember(
  actorEmail: string | null,
  targetEmail: string,
  patch: { role?: UserRole; department?: string; isImportant?: boolean },
): Promise<void> {
  const targetKey = normalizeEmail(targetEmail);
  const patchRole = patch.role !== undefined ? normalizeUserRole(patch.role) : undefined;
  if (patch.role !== undefined && !patchRole) {
    throw new HttpError(400, 'Invalid role.');
  }

  await withTransaction(async (client) => {
    const actor = await assertCallerIsAdmin(client, actorEmail);

    const entryRes = await client.query<{
      role: UserRole;
      department: string;
      is_important: boolean;
    }>(
      'SELECT role, department, is_important FROM staff_allowlist WHERE email_normalized = $1',
      [targetKey],
    );
    const entry = entryRes.rows[0];
    if (!entry) {
      throw new HttpError(404, 'Staff member not found in allowlist.');
    }

    const bootRes = await client.query<{ first_admin_email: string | null }>(
      'SELECT first_admin_email FROM system_bootstrap WHERE id = 1',
    );
    const firstAdmin = bootRes.rows[0]?.first_admin_email;
    const isTargetSuperAdmin = Boolean(
      (firstAdmin && normalizeEmail(firstAdmin) === targetKey) || entry.role === 'super_admin',
    );
    const nextRole = patchRole ?? entry.role;

    if (nextRole === 'super_admin' && !isTargetSuperAdmin) {
      throw new HttpError(400, 'Only the primary Super Admin holds the Super Admin role.');
    }
    if (isTargetSuperAdmin && nextRole !== 'super_admin') {
      throw new HttpError(400, 'Cannot demote the Super Admin account.');
    }

    const existingAccount = await client.query(
      'SELECT 1 FROM user_accounts WHERE email_normalized = $1',
      [targetKey],
    );
    if (isTopAdminRole(entry.role) && !isTopAdminRole(nextRole) && (existingAccount.rowCount ?? 0) > 0) {
      const countRes = await client.query<{ count: string }>(
        "SELECT COUNT(*)::text AS count FROM user_accounts WHERE role IN ('super_admin', 'admin')",
      );
      if (Number(countRes.rows[0]?.count || 0) <= 1) {
        throw new HttpError(400, 'Cannot demote the sole remaining Admin.');
      }
    }

    const nextDepartment =
      patch.department !== undefined ? patch.department.trim() || entry.department : entry.department;
    const nextImportant = patch.isImportant !== undefined ? patch.isImportant : entry.is_important;

    await client.query(
      `UPDATE staff_allowlist
       SET role = $2, department = $3, is_important = $4
       WHERE email_normalized = $1`,
      [targetKey, nextRole, nextDepartment, nextImportant],
    );

    if ((existingAccount.rowCount ?? 0) > 0) {
      await client.query(
        `UPDATE user_accounts
         SET role = $2, department = $3, is_important = $4
         WHERE email_normalized = $1`,
        [targetKey, nextRole, nextDepartment, nextImportant],
      );
    }

    await recordActivity(client, {
      category: 'staff',
      action: 'staff_updated',
      summary: `Updated ${targetKey}: ${USER_ROLE_LABELS[nextRole]} · ${nextDepartment}${
        nextImportant ? ' · Important' : ''
      }.`,
      entityType: 'staff',
      entityId: targetKey,
      entityName: targetKey,
      actorEmail: actor.email,
      actorRole: actor.role,
      targetEmail: targetKey,
    });
  });
}

export async function dbRemoveStaffMember(actorEmail: string | null, targetEmail: string): Promise<void> {
  const targetKey = normalizeEmail(targetEmail);

  await withTransaction(async (client) => {
    const actor = await assertCallerIsAdmin(client, actorEmail);
    if (targetKey === actor.email) {
      throw new HttpError(400, 'You cannot remove your own active Admin account.');
    }

    const bootRes = await client.query<{ first_admin_email: string | null }>(
      'SELECT first_admin_email FROM system_bootstrap WHERE id = 1',
    );
    const firstAdmin = bootRes.rows[0]?.first_admin_email;
    const existingAcc = await client.query<{ role: UserRole }>(
      'SELECT role FROM user_accounts WHERE email_normalized = $1',
      [targetKey],
    );
    if (
      (firstAdmin && normalizeEmail(firstAdmin) === targetKey) ||
      existingAcc.rows[0]?.role === 'super_admin'
    ) {
      throw new HttpError(400, 'Cannot remove the Super Admin account.');
    }

    if (existingAcc.rows[0] && isTopAdminRole(existingAcc.rows[0].role)) {
      const countRes = await client.query<{ count: string }>(
        "SELECT COUNT(*)::text AS count FROM user_accounts WHERE role IN ('super_admin', 'admin')",
      );
      if (Number(countRes.rows[0]?.count || 0) <= 1) {
        throw new HttpError(400, 'Cannot remove the sole remaining Admin.');
      }
    }

    const leadTeamRes = await client.query<{ name: string }>(
      'SELECT name FROM teams WHERE team_lead_email = $1 LIMIT 1',
      [targetKey],
    );
    if (leadTeamRes.rows[0]) {
      throw new HttpError(
        400,
        `Reassign the Team Lead for "${leadTeamRes.rows[0].name}" before removing this staff member.`,
      );
    }

    await client.query('DELETE FROM staff_allowlist WHERE email_normalized = $1', [targetKey]);
    await recordActivity(client, {
      category: 'staff',
      action: 'staff_removed',
      summary: `Removed ${targetKey} from authorized roster.`,
      entityType: 'staff',
      entityId: targetKey,
      entityName: targetKey,
      actorEmail: actor.email,
      actorRole: actor.role,
      targetEmail: targetKey,
    });
  });
}

function isValidAccent(accent: unknown): accent is TitleAccent {
  return accent === 'cyan' || accent === 'indigo' || accent === 'emerald' || accent === 'amber';
}

function isValidWorkStatus(status: unknown): status is WorkStatus {
  return status === 'pending' || status === 'in_progress' || status === 'completed';
}

function isValidWorkPriority(priority: unknown): priority is WorkPriority {
  return priority === 'low' || priority === 'medium' || priority === 'high';
}

async function assertSignedInAccount(client: PoolClient, actorEmail: string | null): Promise<{
  email: string;
  role: UserRole;
}> {
  if (!actorEmail) {
    throw new HttpError(401, 'Sign in required.');
  }
  const normalized = normalizeEmail(actorEmail);
  const res = await client.query<{ role: UserRole }>(
    'SELECT role FROM user_accounts WHERE email_normalized = $1',
    [normalized],
  );
  const row = res.rows[0];
  if (!row) {
    throw new HttpError(401, 'Active account required.');
  }
  return { email: normalized, role: row.role };
}

function parseOptionalIsoTimestamp(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const text = String(raw).trim();
  if (!text) return null;
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) {
    throw new HttpError(400, 'Invalid timing timestamp.');
  }
  return parsed.toISOString();
}

export async function readHomeWorkspaceSnapshot(sessionEmail: string | null): Promise<HomeWorkspaceState> {
  return withTransaction(async (client) => {
    await assertSignedInAccount(client, sessionEmail);
    await syncTimedWorkCompletions(client);

    const titlesRes = await client.query<{
      id: string;
      name: string;
      description: string;
      accent: TitleAccent;
      created_by_email: string;
      created_at: Date;
    }>(
      `SELECT id, name, description, accent, created_by_email, created_at
       FROM work_titles
       ORDER BY created_at ASC`,
    );

    const itemsRes = await client.query<{
      id: string;
      title_id: string;
      work_name: string;
      details: string;
      status: WorkStatus;
      priority: WorkPriority;
      assigned_to_email: string | null;
      due_date: string | null;
      start_at: Date | null;
      due_at: Date | null;
      completed_at: Date | null;
      auto_complete: boolean;
      created_by_email: string;
      created_at: Date;
      updated_at: Date;
    }>(
      `SELECT id, title_id, work_name, details, status, priority, assigned_to_email,
              due_date, start_at, due_at, completed_at, auto_complete,
              created_by_email, created_at, updated_at
       FROM work_items
       ORDER BY updated_at DESC`,
    );

    const titles: WorkTitle[] = titlesRes.rows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      accent: row.accent,
      createdByEmail: row.created_by_email,
      createdAt: toIso(row.created_at),
    }));

    const items: WorkItem[] = itemsRes.rows.map((row) => ({
      id: row.id,
      titleId: row.title_id,
      workName: row.work_name,
      details: row.details,
      status: row.status,
      priority: row.priority,
      assignedToEmail: row.assigned_to_email,
      dueDate: row.due_date,
      startAt: row.start_at ? toIso(row.start_at) : null,
      dueAt: row.due_at ? toIso(row.due_at) : null,
      completedAt: row.completed_at ? toIso(row.completed_at) : null,
      autoComplete: Boolean(row.auto_complete),
      createdByEmail: row.created_by_email,
      createdAt: toIso(row.created_at),
      updatedAt: toIso(row.updated_at),
    }));

    return { titles, items };
  });
}

export async function dbCreateWorkTitle(
  actorEmail: string | null,
  input: { name: string; description?: string; accent?: TitleAccent },
): Promise<void> {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 100) {
    throw new HttpError(400, 'Title name must be between 2 and 100 characters.');
  }
  const description = (input.description ?? '').trim().slice(0, 240);
  const accent: TitleAccent = isValidAccent(input.accent) ? input.accent : 'cyan';

  await withTransaction(async (client) => {
    const actor = await assertSignedInAccount(client, actorEmail);
    const id = `title_${crypto.randomUUID().slice(0, 12)}`;
    await client.query(
      `INSERT INTO work_titles (id, name, description, accent, created_by_email)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, name, description, accent, actor.email],
    );
    await recordActivity(client, {
      category: 'title',
      action: 'title_created',
      summary: `Created Title "${name}".`,
      entityType: 'work_title',
      entityId: id,
      entityName: name,
      actorEmail: actor.email,
      actorRole: actor.role,
    });
  });
}

export async function dbUpdateWorkTitle(
  actorEmail: string | null,
  titleId: string,
  patch: { name?: string; description?: string; accent?: TitleAccent },
): Promise<void> {
  await withTransaction(async (client) => {
    const actor = await assertSignedInAccount(client, actorEmail);
    const existingRes = await client.query<{
      name: string;
      description: string;
      accent: TitleAccent;
    }>('SELECT name, description, accent FROM work_titles WHERE id = $1', [titleId]);
    const existing = existingRes.rows[0];
    if (!existing) {
      throw new HttpError(404, 'Title not found.');
    }

    const nextName = patch.name !== undefined ? patch.name.trim() : existing.name;
    if (nextName.length < 2 || nextName.length > 100) {
      throw new HttpError(400, 'Title name must be between 2 and 100 characters.');
    }
    const nextDesc =
      patch.description !== undefined ? patch.description.trim().slice(0, 240) : existing.description;
    const nextAccent =
      patch.accent !== undefined && isValidAccent(patch.accent) ? patch.accent : existing.accent;

    await client.query(
      `UPDATE work_titles
       SET name = $2, description = $3, accent = $4
       WHERE id = $1`,
      [titleId, nextName, nextDesc, nextAccent],
    );
    await recordActivity(client, {
      category: 'title',
      action: 'title_updated',
      summary: `Updated Title "${nextName}".`,
      entityType: 'work_title',
      entityId: titleId,
      entityName: nextName,
      actorEmail: actor.email,
      actorRole: actor.role,
    });
  });
}

export async function dbDeleteWorkTitle(actorEmail: string | null, titleId: string): Promise<void> {
  await withTransaction(async (client) => {
    const actor = await assertSignedInAccount(client, actorEmail);
    const existingRes = await client.query<{ name: string; created_by_email: string }>(
      'SELECT name, created_by_email FROM work_titles WHERE id = $1',
      [titleId],
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      throw new HttpError(404, 'Title not found.');
    }
    if (actor.role === 'employee' && existing.created_by_email !== actor.email) {
      throw new HttpError(
        403,
        'Only a Super Admin, Admin, Lead, or the creator can remove this Title.',
      );
    }
    await client.query('DELETE FROM work_titles WHERE id = $1', [titleId]);
    await recordActivity(client, {
      category: 'title',
      action: 'title_deleted',
      summary: `Deleted Title "${existing.name}".`,
      entityType: 'work_title',
      entityId: titleId,
      entityName: existing.name,
      actorEmail: actor.email,
      actorRole: actor.role,
    });
  });
}

export async function dbCreateWorkItem(
  actorEmail: string | null,
  input: {
    titleId: string;
    workName: string;
    details?: string;
    status?: WorkStatus;
    priority?: WorkPriority;
    assignedToEmail?: string | null;
    dueDate?: string | null;
    startAt?: string | null;
    dueAt?: string | null;
    autoComplete?: boolean;
  },
): Promise<void> {
  const workName = input.workName.trim();
  if (workName.length < 2 || workName.length > 140) {
    throw new HttpError(400, 'Work name must be between 2 and 140 characters.');
  }
  const details = (input.details ?? '').trim().slice(0, 500);
  const status: WorkStatus = isValidWorkStatus(input.status) ? input.status : 'pending';
  const priority: WorkPriority = isValidWorkPriority(input.priority) ? input.priority : 'medium';
  const assignedToEmail = input.assignedToEmail?.trim()
    ? normalizeEmail(input.assignedToEmail)
    : null;
  const dueAtIso = parseOptionalIsoTimestamp(input.dueAt);
  const startAtIso =
    parseOptionalIsoTimestamp(input.startAt) ??
    (status === 'in_progress' || status === 'completed' ? new Date().toISOString() : null);
  const dueDate = input.dueDate?.trim()
    ? input.dueDate.trim().slice(0, 32)
    : dueAtIso
      ? dueAtIso.slice(0, 10)
      : null;
  const completedAtIso = status === 'completed' ? new Date().toISOString() : null;
  const autoComplete = Boolean(input.autoComplete && dueAtIso);

  await withTransaction(async (client) => {
    const actor = await assertSignedInAccount(client, actorEmail);
    const titleRes = await client.query<{ name: string }>(
      'SELECT name FROM work_titles WHERE id = $1',
      [input.titleId],
    );
    if ((titleRes.rowCount ?? 0) === 0) {
      throw new HttpError(404, 'Parent Title not found.');
    }
    const id = `work_${crypto.randomUUID().slice(0, 12)}`;
    await client.query(
      `INSERT INTO work_items (
         id, title_id, work_name, details, status, priority, assigned_to_email,
         due_date, start_at, due_at, completed_at, auto_complete, created_by_email
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        id,
        input.titleId,
        workName,
        details,
        status,
        priority,
        assignedToEmail,
        dueDate,
        startAtIso,
        dueAtIso,
        completedAtIso,
        autoComplete,
        actor.email,
      ],
    );
    await recordActivity(client, {
      category: 'work',
      action: 'work_created',
      summary: `Created work "${workName}" in ${titleRes.rows[0].name}${
        dueAtIso ? ` with target timing set${autoComplete ? ' (auto-complete)' : ''}` : ''
      }.`,
      entityType: 'work_item',
      entityId: id,
      entityName: workName,
      actorEmail: actor.email,
      actorRole: actor.role,
      targetEmail: assignedToEmail,
    });
  });
}

export async function dbUpdateWorkItem(
  actorEmail: string | null,
  workId: string,
  patch: {
    workName?: string;
    details?: string;
    status?: WorkStatus;
    priority?: WorkPriority;
    assignedToEmail?: string | null;
    dueDate?: string | null;
    startAt?: string | null;
    dueAt?: string | null;
    autoComplete?: boolean;
  },
): Promise<void> {
  await withTransaction(async (client) => {
    const actor = await assertSignedInAccount(client, actorEmail);
    const res = await client.query<{
      work_name: string;
      details: string;
      status: WorkStatus;
      priority: WorkPriority;
      assigned_to_email: string | null;
      due_date: string | null;
      start_at: Date | null;
      due_at: Date | null;
      completed_at: Date | null;
      auto_complete: boolean;
    }>(
      `SELECT work_name, details, status, priority, assigned_to_email, due_date,
              start_at, due_at, completed_at, auto_complete
       FROM work_items WHERE id = $1`,
      [workId],
    );
    const existing = res.rows[0];
    if (!existing) {
      throw new HttpError(404, 'Work item not found.');
    }

    const nextName = patch.workName !== undefined ? patch.workName.trim() : existing.work_name;
    if (nextName.length < 2 || nextName.length > 140) {
      throw new HttpError(400, 'Work name must be between 2 and 140 characters.');
    }
    const nextDetails =
      patch.details !== undefined ? patch.details.trim().slice(0, 500) : existing.details;
    const nextStatus =
      patch.status !== undefined && isValidWorkStatus(patch.status) ? patch.status : existing.status;
    const nextPriority =
      patch.priority !== undefined && isValidWorkPriority(patch.priority)
        ? patch.priority
        : existing.priority;
    const nextAssignee =
      patch.assignedToEmail !== undefined
        ? patch.assignedToEmail?.trim()
          ? normalizeEmail(patch.assignedToEmail)
          : null
        : existing.assigned_to_email;
    const nextDueAt =
      patch.dueAt !== undefined
        ? parseOptionalIsoTimestamp(patch.dueAt)
        : existing.due_at
          ? toIso(existing.due_at)
          : null;
    const nextStartAt =
      patch.startAt !== undefined
        ? parseOptionalIsoTimestamp(patch.startAt)
        : existing.start_at
          ? toIso(existing.start_at)
          : nextStatus === 'in_progress'
            ? new Date().toISOString()
            : null;
    const nextDueDate =
      patch.dueDate !== undefined
        ? patch.dueDate?.trim()
          ? patch.dueDate.trim().slice(0, 32)
          : null
        : patch.dueAt !== undefined
          ? nextDueAt
            ? nextDueAt.slice(0, 10)
            : null
          : existing.due_date;
    const nextCompletedAt =
      nextStatus === 'completed'
        ? existing.status === 'completed' && existing.completed_at
          ? toIso(existing.completed_at)
          : new Date().toISOString()
        : null;
    const nextAutoComplete =
      nextDueAt !== null
        ? patch.autoComplete !== undefined
          ? Boolean(patch.autoComplete)
          : Boolean(existing.auto_complete)
        : false;

    await client.query(
      `UPDATE work_items
       SET work_name = $2, details = $3, status = $4, priority = $5,
           assigned_to_email = $6, due_date = $7, start_at = $8, due_at = $9,
           completed_at = $10, auto_complete = $11, updated_at = NOW()
       WHERE id = $1`,
      [
        workId,
        nextName,
        nextDetails,
        nextStatus,
        nextPriority,
        nextAssignee,
        nextDueDate,
        nextStartAt,
        nextDueAt,
        nextCompletedAt,
        nextAutoComplete,
      ],
    );

    let action = 'work_updated';
    let summary = `Updated "${nextName}".`;
    if (existing.status !== nextStatus) {
      if (nextStatus === 'in_progress') {
        action = 'work_started';
        summary = `Started work on "${nextName}".`;
      } else if (nextStatus === 'completed') {
        action = 'work_completed';
        const timing = evaluateWorkTiming({
          status: 'completed',
          dueAt: nextDueAt,
          dueDate: nextDueDate,
          completedAt: nextCompletedAt,
          autoComplete: nextAutoComplete,
        });
        summary = `Completed "${nextName}"${timing.targetMs ? ` (${timing.label})` : ''}.`;
      } else if (existing.status === 'completed') {
        action = 'work_reopened';
        summary = `Reopened "${nextName}" to Pending.`;
      }
    }

    await recordActivity(client, {
      category: 'work',
      action,
      summary,
      entityType: 'work_item',
      entityId: workId,
      entityName: nextName,
      actorEmail: actor.email,
      actorRole: actor.role,
      targetEmail: nextAssignee,
    });
  });
}

export async function dbDeleteWorkItem(actorEmail: string | null, workId: string): Promise<void> {
  await withTransaction(async (client) => {
    const actor = await assertSignedInAccount(client, actorEmail);
    const existingRes = await client.query<{ work_name: string; created_by_email: string }>(
      'SELECT work_name, created_by_email FROM work_items WHERE id = $1',
      [workId],
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      throw new HttpError(404, 'Work item not found.');
    }
    if (actor.role === 'employee' && existing.created_by_email !== actor.email) {
      throw new HttpError(
        403,
        'Only a Super Admin, Admin, Lead, or the creator can remove this work item.',
      );
    }
    await client.query('DELETE FROM work_items WHERE id = $1', [workId]);
    await recordActivity(client, {
      category: 'work',
      action: 'work_deleted',
      summary: `Deleted work "${existing.work_name}".`,
      entityType: 'work_item',
      entityId: workId,
      entityName: existing.work_name,
      actorEmail: actor.email,
      actorRole: actor.role,
    });
  });
}

async function assertCallerCanManageTeams(
  client: PoolClient,
  actorEmail: string | null,
): Promise<{ email: string; role: UserRole }> {
  const actor = await assertSignedInAccount(client, actorEmail);
  if (!canManageWorkspaceRole(actor.role)) {
    throw new HttpError(403, 'Only a Super Admin, Admin, or Lead can create or modify teams.');
  }
  return actor;
}

async function assertAuthorizedTeamStaff(
  client: PoolClient,
  leadEmail: string,
  memberEmails: string[],
): Promise<void> {
  const required = Array.from(new Set([leadEmail, ...memberEmails]));
  const res = await client.query<{ email_normalized: string }>(
    'SELECT email_normalized FROM staff_allowlist WHERE email_normalized = ANY($1::varchar[])',
    [required],
  );
  const found = new Set(res.rows.map((row) => row.email_normalized));
  const missing = required.filter((email) => !found.has(email));
  if (missing.length > 0) {
    throw new HttpError(400, `Staff not found in authorized roster: ${missing.join(', ')}`);
  }
}

export async function readTeamsSnapshot(sessionEmail: string | null): Promise<WorkTeam[]> {
  const activePool = await getPool();
  const client = await activePool.connect();
  try {
    await assertSignedInAccount(client, sessionEmail);

    const teamsRes = await client.query<{
      id: string;
      name: string;
      department: string;
      description: string;
      team_lead_email: string;
      status: 'active' | 'on_hold';
      accent: 'cyan' | 'indigo' | 'emerald' | 'amber';
      created_by_email: string;
      created_at: Date;
      updated_at: Date;
    }>(
      `SELECT id, name, department, description, team_lead_email, status, accent,
              created_by_email, created_at, updated_at
       FROM teams
       ORDER BY updated_at DESC, created_at DESC`,
    );

    const membersRes = await client.query<{
      team_id: string;
      staff_email: string;
    }>(
      `SELECT team_id, staff_email
       FROM team_members
       ORDER BY staff_email ASC`,
    );

    const membersByTeam = new Map<string, string[]>();
    for (const row of membersRes.rows) {
      const list = membersByTeam.get(row.team_id);
      if (list) {
        list.push(row.staff_email);
      } else {
        membersByTeam.set(row.team_id, [row.staff_email]);
      }
    }

    return teamsRes.rows.map((row) => ({
      id: row.id,
      name: row.name,
      department: row.department,
      description: row.description,
      teamLeadEmail: row.team_lead_email,
      memberEmails: membersByTeam.get(row.id) ?? [],
      status: row.status,
      accent: row.accent,
      createdByEmail: row.created_by_email,
      createdAt: toIso(row.created_at),
      updatedAt: toIso(row.updated_at),
    }));
  } finally {
    client.release();
  }
}

export async function dbCreateTeam(
  actorEmail: string | null,
  input: TeamFormInput,
): Promise<void> {
  let validated;
  try {
    validated = validateTeamInput(input);
  } catch (err) {
    throw new HttpError(400, err instanceof Error ? err.message : 'Invalid team input.');
  }

  await withTransaction(async (client) => {
    const actor = await assertCallerCanManageTeams(client, actorEmail);
    await assertAuthorizedTeamStaff(client, validated.teamLeadEmail, validated.memberEmails);

    const id = `team_${crypto.randomUUID().slice(0, 12)}`;
    await client.query(
      `INSERT INTO teams (
         id, name, department, description, team_lead_email, status, accent, created_by_email
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        id,
        validated.name,
        validated.department,
        validated.description,
        validated.teamLeadEmail,
        validated.status,
        validated.accent,
        actor.email,
      ],
    );

    await client.query(
      `INSERT INTO team_members (team_id, staff_email)
       SELECT $1, UNNEST($2::varchar[])`,
      [id, validated.memberEmails],
    );

    await recordActivity(client, {
      category: 'team',
      action: 'team_created',
      summary: `Created team "${validated.name}" (${validated.department}) · Lead: ${validated.teamLeadEmail} · ${validated.memberEmails.length} staffs.`,
      entityType: 'team',
      entityId: id,
      entityName: validated.name,
      actorEmail: actor.email,
      actorRole: actor.role,
      targetEmail: validated.teamLeadEmail,
    });
  });
}

export async function dbUpdateTeam(
  actorEmail: string | null,
  teamId: string,
  patch: Partial<TeamFormInput>,
): Promise<void> {
  await withTransaction(async (client) => {
    const actor = await assertCallerCanManageTeams(client, actorEmail);

    const existingRes = await client.query<{
      name: string;
      department: string;
      description: string;
      team_lead_email: string;
      status: 'active' | 'on_hold';
      accent: 'cyan' | 'indigo' | 'emerald' | 'amber';
    }>(
      `SELECT name, department, description, team_lead_email, status, accent
       FROM teams WHERE id = $1`,
      [teamId],
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      throw new HttpError(404, 'Team not found.');
    }

    const existingMembersRes = await client.query<{ staff_email: string }>(
      'SELECT staff_email FROM team_members WHERE team_id = $1 ORDER BY staff_email ASC',
      [teamId],
    );

    let validated;
    try {
      validated = validateTeamInput({
        name: patch.name !== undefined ? patch.name : existing.name,
        department: patch.department !== undefined ? patch.department : existing.department,
        description: patch.description !== undefined ? patch.description : existing.description,
        teamLeadEmail:
          patch.teamLeadEmail !== undefined ? patch.teamLeadEmail : existing.team_lead_email,
        memberEmails:
          patch.memberEmails !== undefined
            ? patch.memberEmails
            : existingMembersRes.rows.map((r) => r.staff_email),
        status: patch.status !== undefined ? patch.status : existing.status,
        accent: patch.accent !== undefined ? patch.accent : existing.accent,
      });
    } catch (err) {
      throw new HttpError(400, err instanceof Error ? err.message : 'Invalid team update.');
    }

    await assertAuthorizedTeamStaff(client, validated.teamLeadEmail, validated.memberEmails);

    await client.query(
      `UPDATE teams
       SET name = $2, department = $3, description = $4, team_lead_email = $5,
           status = $6, accent = $7, updated_at = NOW()
       WHERE id = $1`,
      [
        teamId,
        validated.name,
        validated.department,
        validated.description,
        validated.teamLeadEmail,
        validated.status,
        validated.accent,
      ],
    );

    await client.query('DELETE FROM team_members WHERE team_id = $1', [teamId]);
    await client.query(
      `INSERT INTO team_members (team_id, staff_email)
       SELECT $1, UNNEST($2::varchar[])`,
      [teamId, validated.memberEmails],
    );

    await recordActivity(client, {
      category: 'team',
      action: 'team_updated',
      summary: `Updated team "${validated.name}" · Lead: ${validated.teamLeadEmail} · ${validated.memberEmails.length} staffs.`,
      entityType: 'team',
      entityId: teamId,
      entityName: validated.name,
      actorEmail: actor.email,
      actorRole: actor.role,
      targetEmail: validated.teamLeadEmail,
    });
  });
}

export async function dbDeleteTeam(actorEmail: string | null, teamId: string): Promise<void> {
  await withTransaction(async (client) => {
    const actor = await assertCallerCanManageTeams(client, actorEmail);
    const res = await client.query<{ id: string; name: string }>(
      'DELETE FROM teams WHERE id = $1 RETURNING id, name',
      [teamId],
    );
    const deleted = res.rows[0];
    if (!deleted) {
      throw new HttpError(404, 'Team not found.');
    }
    await recordActivity(client, {
      category: 'team',
      action: 'team_deleted',
      summary: `Deleted team "${deleted.name}".`,
      entityType: 'team',
      entityId: deleted.id,
      entityName: deleted.name,
      actorEmail: actor.email,
      actorRole: actor.role,
    });
  });
}

export async function readActivityLogsSnapshot(
  sessionEmail: string | null,
  options?: { category?: string; limit?: number },
): Promise<ActivityLogEntry[]> {
  return withTransaction(async (client) => {
    await assertSignedInAccount(client, sessionEmail);
    await syncTimedWorkCompletions(client);

    const limit = Math.min(120, Math.max(10, Number(options?.limit || 60)));
    const categoryFilter = (options?.category ?? 'all').trim().toLowerCase();

    let whereClause = '';
    const params: unknown[] = [limit];
    if (categoryFilter === 'work') {
      whereClause = "WHERE category IN ('work', 'title')";
    } else if (categoryFilter === 'team' || categoryFilter === 'staff' || categoryFilter === 'auth') {
      whereClause = 'WHERE category = $2';
      params.push(categoryFilter);
    }

    const res = await client.query<{
      id: string;
      category: ActivityCategory;
      action: string;
      summary: string;
      entity_type: string;
      entity_id: string | null;
      entity_name: string | null;
      actor_email: string;
      actor_name: string;
      actor_role: string;
      target_email: string | null;
      created_at: Date;
    }>(
      `SELECT id, category, action, summary, entity_type, entity_id, entity_name,
              actor_email, actor_name, actor_role, target_email, created_at
       FROM activity_logs
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT $1`,
      params,
    );

    return res.rows.map((row) => ({
      id: row.id,
      category: row.category,
      action: row.action,
      summary: row.summary,
      entityType: row.entity_type,
      entityId: row.entity_id,
      entityName: row.entity_name,
      actorEmail: row.actor_email,
      actorName: row.actor_name,
      actorRole: row.actor_role,
      targetEmail: row.target_email,
      createdAt: toIso(row.created_at),
    }));
  });
}
