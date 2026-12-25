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
  createEmptyAuthState,
  isSuperAdmin,
  isValidEmail,
  normalizeEmail,
  validatePasswordStrength,
} from '../src/core/authEngine.ts';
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
       ) VALUES ($1, $2, 'admin', 'Executive Management', TRUE, $1, 'active', $3)
       ON CONFLICT (email_normalized) DO UPDATE
       SET role = 'admin',
           is_important = TRUE,
           status = 'active',
           user_id = COALESCE(staff_allowlist.user_id, EXCLUDED.user_id)`,
      [emailKey, SUPER_ADMIN_EMAIL, uid],
    );

    await client.query(
      `INSERT INTO user_accounts (
         email_normalized, uid, email_display, full_name, role, department, is_important,
         auth_provider, password_hash, salt
       ) VALUES ($1, $2, $3, $4, 'admin', 'Executive Management', TRUE, 'password', $5, $6)
       ON CONFLICT (email_normalized) DO UPDATE
       SET role = 'admin',
           is_important = TRUE,
           password_hash = COALESCE(user_accounts.password_hash, EXCLUDED.password_hash),
           salt = COALESCE(user_accounts.salt, EXCLUDED.salt)`,
      [emailKey, uid, SUPER_ADMIN_EMAIL, SUPER_ADMIN_NAME, SUPER_ADMIN_PASSWORD_HASH, SUPER_ADMIN_SALT],
    );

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
        'This email has not been authorized by an Admin. Ask your Admin to add it first.',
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
       ) VALUES ($1, $2, 'admin', 'Executive Management', TRUE, $1, 'active', $3)`,
      [normalized, input.email.trim(), uid],
    );

    await client.query(
      `INSERT INTO user_accounts (
         email_normalized, uid, email_display, full_name, role, department, is_important,
         auth_provider, password_hash, salt
       ) VALUES ($1, $2, $3, $4, 'admin', 'Executive Management', TRUE, 'password', $5, $6)`,
      [normalized, uid, input.email.trim(), fullName, hash, salt],
    );

    return normalized;
  });
}

async function assertCallerIsAdmin(client: PoolClient, actorEmail: string | null): Promise<string> {
  if (!actorEmail) {
    throw new HttpError(401, 'Sign in required.');
  }
  const normalized = normalizeEmail(actorEmail);
  const res = await client.query<{ role: UserRole }>(
    'SELECT role FROM user_accounts WHERE email_normalized = $1',
    [normalized],
  );
  if (res.rows[0]?.role !== 'admin') {
    throw new HttpError(403, 'Only an Admin can perform this action.');
  }
  return normalized;
}

function isValidRole(role: unknown): role is UserRole {
  return role === 'admin' || role === 'incharge' || role === 'employee';
}

export async function dbAuthorizeStaff(
  actorEmail: string | null,
  input: { email: string; role: UserRole; department: string; isImportant: boolean },
): Promise<void> {
  const targetKey = normalizeEmail(input.email);
  if (!isValidEmail(targetKey)) {
    throw new HttpError(400, 'Enter a valid staff email address.');
  }
  if (!isValidRole(input.role)) {
    throw new HttpError(400, 'Invalid role.');
  }
  const department = input.department.trim() || 'Operations';

  await withTransaction(async (client) => {
    const actor = await assertCallerIsAdmin(client, actorEmail);
    const bootRes = await client.query<{ first_admin_email: string | null }>(
      'SELECT first_admin_email FROM system_bootstrap WHERE id = 1',
    );
    const firstAdmin = bootRes.rows[0]?.first_admin_email;

    if (firstAdmin && normalizeEmail(firstAdmin) === targetKey && input.role !== 'admin') {
      throw new HttpError(400, 'Cannot demote the Super Admin account.');
    }

    const accountRes = await client.query<{ uid: string; role: UserRole }>(
      'SELECT uid, role FROM user_accounts WHERE email_normalized = $1',
      [targetKey],
    );
    const existingAccount = accountRes.rows[0];

    if (existingAccount?.role === 'admin' && input.role !== 'admin') {
      const countRes = await client.query<{ count: string }>(
        "SELECT COUNT(*)::text AS count FROM user_accounts WHERE role = 'admin'",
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
        input.role,
        department,
        Boolean(input.isImportant),
        actor,
        existingAccount ? 'active' : 'invited',
        existingAccount?.uid ?? null,
      ],
    );

    if (existingAccount) {
      await client.query(
        `UPDATE user_accounts
         SET role = $2, department = $3, is_important = $4
         WHERE email_normalized = $1`,
        [targetKey, input.role, department, Boolean(input.isImportant)],
      );
    }
  });
}

export async function dbUpdateStaffMember(
  actorEmail: string | null,
  targetEmail: string,
  patch: { role?: UserRole; department?: string; isImportant?: boolean },
): Promise<void> {
  const targetKey = normalizeEmail(targetEmail);
  if (patch.role !== undefined && !isValidRole(patch.role)) {
    throw new HttpError(400, 'Invalid role.');
  }

  await withTransaction(async (client) => {
    await assertCallerIsAdmin(client, actorEmail);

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
    const nextRole = patch.role ?? entry.role;

    if (firstAdmin && normalizeEmail(firstAdmin) === targetKey && nextRole !== 'admin') {
      throw new HttpError(400, 'Cannot demote the Super Admin account.');
    }

    const existingAccount = await client.query(
      'SELECT 1 FROM user_accounts WHERE email_normalized = $1',
      [targetKey],
    );
    if (entry.role === 'admin' && nextRole !== 'admin' && (existingAccount.rowCount ?? 0) > 0) {
      const countRes = await client.query<{ count: string }>(
        "SELECT COUNT(*)::text AS count FROM user_accounts WHERE role = 'admin'",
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
  });
}

export async function dbRemoveStaffMember(actorEmail: string | null, targetEmail: string): Promise<void> {
  const targetKey = normalizeEmail(targetEmail);

  await withTransaction(async (client) => {
    const actor = await assertCallerIsAdmin(client, actorEmail);
    if (targetKey === actor) {
      throw new HttpError(400, 'You cannot remove your own active Admin account.');
    }

    const bootRes = await client.query<{ first_admin_email: string | null }>(
      'SELECT first_admin_email FROM system_bootstrap WHERE id = 1',
    );
    const firstAdmin = bootRes.rows[0]?.first_admin_email;
    const stateShim = {
      bootstrap: {
        adminClaimed: true,
        firstAdminEmail: firstAdmin ?? null,
        claimedAt: null,
      },
      allowlist: {},
      accounts: {},
      currentUserEmail: null,
    };
    if (isSuperAdmin(stateShim, targetKey)) {
      throw new HttpError(400, 'Cannot remove the Super Admin account.');
    }

    const existingAcc = await client.query<{ role: UserRole }>(
      'SELECT role FROM user_accounts WHERE email_normalized = $1',
      [targetKey],
    );
    if (existingAcc.rows[0]?.role === 'admin') {
      const countRes = await client.query<{ count: string }>(
        "SELECT COUNT(*)::text AS count FROM user_accounts WHERE role = 'admin'",
      );
      if (Number(countRes.rows[0]?.count || 0) <= 1) {
        throw new HttpError(400, 'Cannot remove the sole remaining Admin.');
      }
    }

    await client.query('DELETE FROM staff_allowlist WHERE email_normalized = $1', [targetKey]);
  });
}
