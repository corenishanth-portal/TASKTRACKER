import {
  claimFirstAdmin,
  createEmptyAuthState,
  normalizeEmail,
  TaskTrackerAuthState,
} from '../core/authEngine';

const STORAGE_KEY = 'task_tracker_step1_state_v1';

export const SUPER_ADMIN_EMAIL = 'nishanthv041@gmail.com';
const SUPER_ADMIN_NAME = 'Nishanth';
const SUPER_ADMIN_SALT = '99d4ebbaf9ca2c36f4fc4c405b58929f';
const SUPER_ADMIN_PASSWORD_HASH = 'e965857be2f78318d4a84b2e3bb97ed7640a69b01d69aea71bdfc6c3e11b1188';
const SUPER_ADMIN_SEEDED_AT = '2026-12-23T00:00:00.000Z';

export function createDefaultSuperAdminState(): TaskTrackerAuthState {
  const { nextState } = claimFirstAdmin(createEmptyAuthState(), {
    email: SUPER_ADMIN_EMAIL,
    fullName: SUPER_ADMIN_NAME,
    authProvider: 'password',
    passwordHash: SUPER_ADMIN_PASSWORD_HASH,
    salt: SUPER_ADMIN_SALT,
    nowIso: SUPER_ADMIN_SEEDED_AT,
  });

  return {
    ...nextState,
    currentUserEmail: null,
  };
}

export function ensureSuperAdminState(state: TaskTrackerAuthState): {
  state: TaskTrackerAuthState;
  changed: boolean;
} {
  const emailKey = normalizeEmail(SUPER_ADMIN_EMAIL);
  const existingAccount = state.accounts[emailKey];
  const existingAllowlist = state.allowlist[emailKey];

  const isAlreadyConfigured =
    state.bootstrap.adminClaimed &&
    state.bootstrap.firstAdminEmail === emailKey &&
    existingAccount?.role === 'super_admin' &&
    existingAccount?.isImportant &&
    Boolean(existingAccount?.passwordHash && existingAccount?.salt) &&
    existingAllowlist?.role === 'super_admin' &&
    existingAllowlist?.isImportant &&
    existingAllowlist?.status === 'active';

  if (isAlreadyConfigured) {
    return { state, changed: false };
  }

  const uid = existingAccount?.uid ?? `usr_${emailKey.replace(/[^a-z0-9]/g, '_')}`;
  const seededAccount = {
    uid,
    emailNormalized: emailKey,
    emailDisplay: existingAccount?.emailDisplay ?? SUPER_ADMIN_EMAIL,
    fullName: existingAccount?.fullName || SUPER_ADMIN_NAME,
    role: 'super_admin' as const,
    department: existingAccount?.department || 'Executive Management',
    isImportant: true,
    authProvider: existingAccount?.passwordHash ? existingAccount.authProvider : ('password' as const),
    passwordHash: existingAccount?.passwordHash || SUPER_ADMIN_PASSWORD_HASH,
    salt: existingAccount?.salt || SUPER_ADMIN_SALT,
    createdAt: existingAccount?.createdAt || SUPER_ADMIN_SEEDED_AT,
    lastLoginAt: existingAccount?.lastLoginAt || SUPER_ADMIN_SEEDED_AT,
  };

  const seededAllowlist = {
    emailNormalized: emailKey,
    emailDisplay: existingAllowlist?.emailDisplay ?? SUPER_ADMIN_EMAIL,
    role: 'super_admin' as const,
    department: existingAllowlist?.department || 'Executive Management',
    isImportant: true,
    addedByEmail: existingAllowlist?.addedByEmail || emailKey,
    addedAt: existingAllowlist?.addedAt || SUPER_ADMIN_SEEDED_AT,
    status: 'active' as const,
    userId: uid,
  };

  return {
    state: {
      bootstrap: {
        adminClaimed: true,
        firstAdminEmail: emailKey,
        claimedAt: state.bootstrap.claimedAt || SUPER_ADMIN_SEEDED_AT,
      },
      allowlist: {
        ...state.allowlist,
        [emailKey]: seededAllowlist,
      },
      accounts: {
        ...state.accounts,
        [emailKey]: seededAccount,
      },
      currentUserEmail: state.currentUserEmail,
    },
    changed: true,
  };
}

export function loadAuthState(): TaskTrackerAuthState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createDefaultSuperAdminState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as TaskTrackerAuthState;
    if (!parsed || typeof parsed !== 'object' || !parsed.bootstrap || !parsed.allowlist || !parsed.accounts) {
      const seeded = createDefaultSuperAdminState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const { state, changed } = ensureSuperAdminState(parsed);
    if (changed) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
    return state;
  } catch {
    return createDefaultSuperAdminState();
  }
}

export function saveAuthState(state: TaskTrackerAuthState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function subscribeAuthState(onChange: (state: TaskTrackerAuthState) => void): () => void {
  const handler = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      onChange(loadAuthState());
    }
  };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}

export function generateSaltHex(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPasswordWithSalt(password: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
