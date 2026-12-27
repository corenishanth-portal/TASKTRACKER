export type UserRole = 'super_admin' | 'admin' | 'lead' | 'employee';

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  lead: 'Lead',
  employee: 'Employee',
};

/** Normalizes incoming or legacy role values (mapping legacy "incharge" to "lead"). */
export function normalizeUserRole(raw: unknown): UserRole | null {
  if (raw === 'super_admin' || raw === 'admin' || raw === 'lead' || raw === 'employee') {
    return raw;
  }
  if (raw === 'incharge') {
    return 'lead';
  }
  return null;
}

export function isTopAdminRole(role: UserRole): boolean {
  return role === 'super_admin' || role === 'admin';
}

export function canManageWorkspaceRole(role: UserRole): boolean {
  return role === 'super_admin' || role === 'admin' || role === 'lead';
}

export type AuthProvider = 'password' | 'google';

export interface StaffAllowlistEntry {
  emailNormalized: string;
  emailDisplay: string;
  role: UserRole;
  department: string;
  isImportant: boolean;
  addedByEmail: string;
  addedAt: string;
  status: 'invited' | 'active';
  userId?: string;
}

export interface UserAccount {
  uid: string;
  emailNormalized: string;
  emailDisplay: string;
  fullName: string;
  role: UserRole;
  department: string;
  isImportant: boolean;
  authProvider: AuthProvider;
  passwordHash?: string;
  salt?: string;
  createdAt: string;
  lastLoginAt: string;
}

export interface SystemBootstrapState {
  adminClaimed: boolean;
  firstAdminEmail: string | null;
  claimedAt: string | null;
}

export interface TaskTrackerAuthState {
  bootstrap: SystemBootstrapState;
  allowlist: Record<string, StaffAllowlistEntry>;
  accounts: Record<string, UserAccount>;
  currentUserEmail: string | null;
}

export interface RoleSummary {
  totalStaff: number;
  activeAccounts: number;
  pendingInvites: number;
  importantCount: number;
  byRole: Record<UserRole, number>;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function createEmptyAuthState(): TaskTrackerAuthState {
  return {
    bootstrap: {
      adminClaimed: false,
      firstAdminEmail: null,
      claimedAt: null,
    },
    allowlist: {},
    accounts: {},
    currentUserEmail: null,
  };
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  return normalized.length > 0 && normalized.length <= 254 && EMAIL_REGEX.test(normalized);
}

export function validatePasswordStrength(password: string): { valid: boolean; reason?: string } {
  if (password.length < 8) {
    return { valid: false, reason: 'Password must be at least 8 characters.' };
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return { valid: false, reason: 'Password must include both letters and numbers.' };
  }
  return { valid: true };
}

export function canBootstrapFirstAdmin(state: TaskTrackerAuthState): boolean {
  if (state.bootstrap.adminClaimed) {
    return false;
  }
  const hasAnyAdmin = Object.values(state.accounts).some((account) => isTopAdminRole(account.role));
  return !hasAnyAdmin;
}

export function getCurrentUser(state: TaskTrackerAuthState): UserAccount | null {
  if (!state.currentUserEmail) {
    return null;
  }
  return state.accounts[normalizeEmail(state.currentUserEmail)] ?? null;
}

export function isSuperAdmin(state: TaskTrackerAuthState, email: string): boolean {
  const normalized = normalizeEmail(email);
  const firstAdmin = state.bootstrap.firstAdminEmail;
  if (firstAdmin && normalized === normalizeEmail(firstAdmin)) {
    return true;
  }
  return (
    state.accounts[normalized]?.role === 'super_admin' ||
    state.allowlist[normalized]?.role === 'super_admin'
  );
}

export function claimFirstAdmin(
  state: TaskTrackerAuthState,
  input: {
    email: string;
    fullName: string;
    authProvider: AuthProvider;
    passwordHash?: string;
    salt?: string;
    nowIso: string;
  },
): { nextState: TaskTrackerAuthState; account: UserAccount } {
  if (!canBootstrapFirstAdmin(state)) {
    throw new Error('First admin setup is already locked. Ask an existing Admin to authorize your email.');
  }

  const emailNormalized = normalizeEmail(input.email);
  if (!isValidEmail(emailNormalized)) {
    throw new Error('Enter a valid work email address.');
  }

  const fullName = input.fullName.trim();
  if (fullName.length < 2) {
    throw new Error('Enter your full name (at least 2 characters).');
  }

  if (input.authProvider === 'password' && (!input.passwordHash || !input.salt)) {
    throw new Error('Password credentials are required for email sign-up.');
  }

  const uid = `usr_${emailNormalized.replace(/[^a-z0-9]/g, '_')}`;
  const account: UserAccount = {
    uid,
    emailNormalized,
    emailDisplay: input.email.trim(),
    fullName,
    role: 'super_admin',
    department: 'Executive Management',
    isImportant: true,
    authProvider: input.authProvider,
    passwordHash: input.passwordHash,
    salt: input.salt,
    createdAt: input.nowIso,
    lastLoginAt: input.nowIso,
  };

  const allowlistEntry: StaffAllowlistEntry = {
    emailNormalized,
    emailDisplay: input.email.trim(),
    role: 'super_admin',
    department: 'Executive Management',
    isImportant: true,
    addedByEmail: emailNormalized,
    addedAt: input.nowIso,
    status: 'active',
    userId: uid,
  };

  const nextState: TaskTrackerAuthState = {
    bootstrap: {
      adminClaimed: true,
      firstAdminEmail: emailNormalized,
      claimedAt: input.nowIso,
    },
    allowlist: {
      ...state.allowlist,
      [emailNormalized]: allowlistEntry,
    },
    accounts: {
      ...state.accounts,
      [emailNormalized]: account,
    },
    currentUserEmail: emailNormalized,
  };

  return { nextState, account };
}

export function authorizeStaffEmail(
  state: TaskTrackerAuthState,
  actorEmail: string,
  input: {
    email: string;
    role: UserRole;
    department: string;
    isImportant: boolean;
    nowIso: string;
  },
): { nextState: TaskTrackerAuthState; entry: StaffAllowlistEntry } {
  const actor = state.accounts[normalizeEmail(actorEmail)];
  if (!actor || !isTopAdminRole(actor.role)) {
    throw new Error('Only a Super Admin or Admin can authorize staff emails.');
  }

  const emailNormalized = normalizeEmail(input.email);
  if (!isValidEmail(emailNormalized)) {
    throw new Error('Enter a valid staff email address.');
  }

  const department = input.department.trim() || 'Operations';
  const existingAllowlist = state.allowlist[emailNormalized];
  const existingAccount = state.accounts[emailNormalized];

  if (input.role === 'super_admin' && !isSuperAdmin(state, emailNormalized)) {
    throw new Error('Only the bootstrapped Super Admin holds the Super Admin role.');
  }

  if (isSuperAdmin(state, emailNormalized) && input.role !== 'super_admin') {
    throw new Error('Cannot demote the Super Admin account.');
  }

  if (isTopAdminRole(existingAllowlist?.role ?? 'employee') && !isTopAdminRole(input.role)) {
    const activeTopAdmins = Object.values(state.accounts).filter((acc) => isTopAdminRole(acc.role));
    if (existingAccount && activeTopAdmins.length <= 1) {
      throw new Error('Cannot demote the sole remaining Admin account.');
    }
  }

  const entry: StaffAllowlistEntry = {
    emailNormalized,
    emailDisplay: input.email.trim(),
    role: input.role,
    department,
    isImportant: input.isImportant,
    addedByEmail: actor.emailNormalized,
    addedAt: existingAllowlist?.addedAt ?? input.nowIso,
    status: existingAccount ? 'active' : 'invited',
    userId: existingAccount?.uid,
  };

  const nextAccounts = { ...state.accounts };
  if (existingAccount) {
    nextAccounts[emailNormalized] = {
      ...existingAccount,
      role: input.role,
      department,
      isImportant: input.isImportant,
    };
  }

  return {
    nextState: {
      ...state,
      allowlist: {
        ...state.allowlist,
        [emailNormalized]: entry,
      },
      accounts: nextAccounts,
    },
    entry,
  };
}

export function updateStaffMember(
  state: TaskTrackerAuthState,
  actorEmail: string,
  targetEmail: string,
  patch: { role?: UserRole; department?: string; isImportant?: boolean },
): TaskTrackerAuthState {
  const actor = state.accounts[normalizeEmail(actorEmail)];
  if (!actor || !isTopAdminRole(actor.role)) {
    throw new Error('Only a Super Admin or Admin can update staff roles.');
  }

  const targetKey = normalizeEmail(targetEmail);
  const entry = state.allowlist[targetKey];
  if (!entry) {
    throw new Error('Staff member not found in allowlist.');
  }

  const nextRole = patch.role ?? entry.role;
  const existingAccount = state.accounts[targetKey];

  if (nextRole === 'super_admin' && !isSuperAdmin(state, targetKey)) {
    throw new Error('Only the primary Super Admin holds the Super Admin role.');
  }

  if (isSuperAdmin(state, targetKey) && nextRole !== 'super_admin') {
    throw new Error('Cannot demote the Super Admin account.');
  }

  if (isTopAdminRole(entry.role) && !isTopAdminRole(nextRole) && existingAccount) {
    const adminCount = Object.values(state.accounts).filter((acc) => isTopAdminRole(acc.role)).length;
    if (adminCount <= 1) {
      throw new Error('Cannot demote the sole remaining Admin.');
    }
  }

  const updatedEntry: StaffAllowlistEntry = {
    ...entry,
    role: nextRole,
    department: patch.department !== undefined ? patch.department.trim() || entry.department : entry.department,
    isImportant: patch.isImportant !== undefined ? patch.isImportant : entry.isImportant,
  };

  const nextAccounts = { ...state.accounts };
  if (existingAccount) {
    nextAccounts[targetKey] = {
      ...existingAccount,
      role: updatedEntry.role,
      department: updatedEntry.department,
      isImportant: updatedEntry.isImportant,
    };
  }

  return {
    ...state,
    allowlist: {
      ...state.allowlist,
      [targetKey]: updatedEntry,
    },
    accounts: nextAccounts,
  };
}

export function removeStaffMember(
  state: TaskTrackerAuthState,
  actorEmail: string,
  targetEmail: string,
): TaskTrackerAuthState {
  const actorKey = normalizeEmail(actorEmail);
  const actor = state.accounts[actorKey];
  if (!actor || !isTopAdminRole(actor.role)) {
    throw new Error('Only a Super Admin or Admin can remove staff access.');
  }

  const targetKey = normalizeEmail(targetEmail);
  if (targetKey === actorKey) {
    throw new Error('You cannot remove your own active Admin account.');
  }
  if (isSuperAdmin(state, targetKey)) {
    throw new Error('Cannot remove the Super Admin account.');
  }

  const existingAccount = state.accounts[targetKey];
  if (existingAccount && isTopAdminRole(existingAccount.role)) {
    const adminCount = Object.values(state.accounts).filter((acc) => isTopAdminRole(acc.role)).length;
    if (adminCount <= 1) {
      throw new Error('Cannot remove the sole remaining Admin.');
    }
  }

  const nextAllowlist = { ...state.allowlist };
  delete nextAllowlist[targetKey];

  const nextAccounts = { ...state.accounts };
  delete nextAccounts[targetKey];

  return {
    ...state,
    allowlist: nextAllowlist,
    accounts: nextAccounts,
  };
}

export function evaluateAccountCreation(
  state: TaskTrackerAuthState,
  email: string,
): { allowed: boolean; allowlistEntry?: StaffAllowlistEntry; reason?: string } {
  const normalized = normalizeEmail(email);
  if (!isValidEmail(normalized)) {
    return { allowed: false, reason: 'Enter a valid email address.' };
  }

  if (state.accounts[normalized]) {
    return { allowed: false, reason: 'An account already exists for this email. Switch to Sign in.' };
  }

  const entry = state.allowlist[normalized];
  if (!entry) {
    return {
      allowed: false,
      reason: 'This email has not been authorized by an Admin. Ask your Admin to add it first.',
    };
  }

  return { allowed: true, allowlistEntry: entry };
}

export function createAuthorizedAccount(
  state: TaskTrackerAuthState,
  input: {
    email: string;
    fullName: string;
    authProvider: AuthProvider;
    passwordHash?: string;
    salt?: string;
    nowIso: string;
  },
): { nextState: TaskTrackerAuthState; account: UserAccount } {
  const gate = evaluateAccountCreation(state, input.email);
  if (!gate.allowed || !gate.allowlistEntry) {
    throw new Error(gate.reason ?? 'Account creation is not authorized.');
  }

  const fullName = input.fullName.trim();
  if (fullName.length < 2) {
    throw new Error('Enter your full name (at least 2 characters).');
  }

  if (input.authProvider === 'password' && (!input.passwordHash || !input.salt)) {
    throw new Error('Password credentials are required.');
  }

  const emailNormalized = gate.allowlistEntry.emailNormalized;
  const uid = `usr_${emailNormalized.replace(/[^a-z0-9]/g, '_')}`;

  const account: UserAccount = {
    uid,
    emailNormalized,
    emailDisplay: gate.allowlistEntry.emailDisplay,
    fullName,
    role: gate.allowlistEntry.role,
    department: gate.allowlistEntry.department,
    isImportant: gate.allowlistEntry.isImportant,
    authProvider: input.authProvider,
    passwordHash: input.passwordHash,
    salt: input.salt,
    createdAt: input.nowIso,
    lastLoginAt: input.nowIso,
  };

  const nextState: TaskTrackerAuthState = {
    ...state,
    allowlist: {
      ...state.allowlist,
      [emailNormalized]: {
        ...gate.allowlistEntry,
        status: 'active',
        userId: uid,
      },
    },
    accounts: {
      ...state.accounts,
      [emailNormalized]: account,
    },
    currentUserEmail: emailNormalized,
  };

  return { nextState, account };
}

export function authenticatePasswordAccount(
  state: TaskTrackerAuthState,
  email: string,
  computedPasswordHash: string,
  nowIso: string,
): { nextState: TaskTrackerAuthState; account: UserAccount } {
  const normalized = normalizeEmail(email);
  if (!isValidEmail(normalized)) {
    throw new Error('Enter a valid email address.');
  }

  const account = state.accounts[normalized];
  if (!account) {
    if (state.allowlist[normalized]) {
      throw new Error('Your email is authorized, but your account is not created yet. Switch to Create account.');
    }
    throw new Error('No account found for this email address.');
  }

  if (!state.allowlist[normalized]) {
    throw new Error('Your organization access has been revoked by an Admin.');
  }

  if (account.authProvider === 'google' && !account.passwordHash) {
    throw new Error('This account uses Google sign-in. Continue with Google or reset your password.');
  }

  if (account.passwordHash !== computedPasswordHash) {
    throw new Error('Incorrect password. Please try again or reset your password.');
  }

  const updatedAccount: UserAccount = {
    ...account,
    lastLoginAt: nowIso,
  };

  return {
    nextState: {
      ...state,
      accounts: {
        ...state.accounts,
        [normalized]: updatedAccount,
      },
      currentUserEmail: normalized,
    },
    account: updatedAccount,
  };
}

export function authenticateWithGoogle(
  state: TaskTrackerAuthState,
  input: {
    email: string;
    fullName: string;
    nowIso: string;
  },
): { nextState: TaskTrackerAuthState; account: UserAccount; isNewAccount: boolean } {
  const normalized = normalizeEmail(input.email);
  if (!isValidEmail(normalized)) {
    throw new Error('Enter a valid Google email address.');
  }

  const existing = state.accounts[normalized];
  if (existing) {
    if (!state.allowlist[normalized]) {
      throw new Error('Your organization access has been revoked by an Admin.');
    }
    const updated: UserAccount = {
      ...existing,
      lastLoginAt: input.nowIso,
    };
    return {
      nextState: {
        ...state,
        accounts: {
          ...state.accounts,
          [normalized]: updated,
        },
        currentUserEmail: normalized,
      },
      account: updated,
      isNewAccount: false,
    };
  }

  const created = createAuthorizedAccount(state, {
    email: input.email,
    fullName: input.fullName.trim() || normalized.split('@')[0],
    authProvider: 'google',
    nowIso: input.nowIso,
  });

  return {
    ...created,
    isNewAccount: true,
  };
}

export function resetAccountPassword(
  state: TaskTrackerAuthState,
  email: string,
  newPasswordHash: string,
  newSalt: string,
): TaskTrackerAuthState {
  const normalized = normalizeEmail(email);
  const account = state.accounts[normalized];
  if (!account) {
    throw new Error('No active account found for that email address.');
  }

  return {
    ...state,
    accounts: {
      ...state.accounts,
      [normalized]: {
        ...account,
        authProvider: 'password',
        passwordHash: newPasswordHash,
        salt: newSalt,
      },
    },
  };
}

export function signOutUser(state: TaskTrackerAuthState): TaskTrackerAuthState {
  return {
    ...state,
    currentUserEmail: null,
  };
}

export function computeRoleSummary(state: TaskTrackerAuthState): RoleSummary {
  const entries = Object.values(state.allowlist);
  const byRole: Record<UserRole, number> = {
    super_admin: 0,
    admin: 0,
    lead: 0,
    employee: 0,
  };

  let activeAccounts = 0;
  let pendingInvites = 0;
  let importantCount = 0;

  for (const entry of entries) {
    byRole[entry.role] += 1;
    if (entry.status === 'active') {
      activeAccounts += 1;
    } else {
      pendingInvites += 1;
    }
    if (entry.isImportant) {
      importantCount += 1;
    }
  }

  return {
    totalStaff: entries.length,
    activeAccounts,
    pendingInvites,
    importantCount,
    byRole,
  };
}

export function createSampleRosterState(
  nowIso: string,
  adminCredentials: { passwordHash: string; salt: string },
): TaskTrackerAuthState {
  const base = createEmptyAuthState();
  const { nextState: withSuperAdmin } = claimFirstAdmin(base, {
    email: 'superadmin@tasktracker.io',
    fullName: 'Elena Vance',
    authProvider: 'password',
    passwordHash: adminCredentials.passwordHash,
    salt: adminCredentials.salt,
    nowIso,
  });

  const { nextState: withAdmin } = authorizeStaffEmail(withSuperAdmin, 'superadmin@tasktracker.io', {
    email: 'admin@tasktracker.io',
    role: 'admin',
    department: 'Operations',
    isImportant: true,
    nowIso,
  });

  const { nextState: withLead } = authorizeStaffEmail(withAdmin, 'superadmin@tasktracker.io', {
    email: 'lead@tasktracker.io',
    role: 'lead',
    department: 'Field Operations',
    isImportant: true,
    nowIso,
  });

  const { nextState: withEmp } = authorizeStaffEmail(withLead, 'superadmin@tasktracker.io', {
    email: 'employee@tasktracker.io',
    role: 'employee',
    department: 'Site Engineering',
    isImportant: false,
    nowIso,
  });

  return withEmp;
}
