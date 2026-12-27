import test from 'node:test';
import assert from 'node:assert/strict';
import {
  authenticatePasswordAccount,
  authenticateWithGoogle,
  authorizeStaffEmail,
  canBootstrapFirstAdmin,
  claimFirstAdmin,
  computeRoleSummary,
  createAuthorizedAccount,
  createEmptyAuthState,
  evaluateAccountCreation,
  isSuperAdmin,
  removeStaffMember,
  resetAccountPassword,
  signOutUser,
  updateStaffMember,
  validatePasswordStrength,
} from './authEngine';
import {
  SUPER_ADMIN_EMAIL,
  createDefaultSuperAdminState,
  ensureSuperAdminState,
  hashPasswordWithSalt,
} from '../services/storageService';

const NOW = '2026-12-21T10:00:00.000Z';

test('first admin bootstrap succeeds once and locks permanently afterward', () => {
  const initial = createEmptyAuthState();
  assert.equal(canBootstrapFirstAdmin(initial), true);

  const { nextState, account } = claimFirstAdmin(initial, {
    email: 'Admin@Corp.com',
    fullName: 'Maya Lin',
    authProvider: 'password',
    passwordHash: 'hash_1',
    salt: 'salt_1',
    nowIso: NOW,
  });

  assert.equal(account.role, 'super_admin');
  assert.equal(account.emailNormalized, 'admin@corp.com');
  assert.equal(nextState.bootstrap.adminClaimed, true);
  assert.equal(canBootstrapFirstAdmin(nextState), false);

  assert.throws(() => {
    claimFirstAdmin(nextState, {
      email: 'attacker@corp.com',
      fullName: 'Attacker',
      authProvider: 'password',
      passwordHash: 'hash_2',
      salt: 'salt_2',
      nowIso: NOW,
    });
  }, /already locked/i);
});

test('only emails added by admin can create accounts via email or Google', () => {
  const initial = createEmptyAuthState();
  const { nextState: adminState } = claimFirstAdmin(initial, {
    email: 'admin@corp.com',
    fullName: 'Maya Lin',
    authProvider: 'password',
    passwordHash: 'hash_1',
    salt: 'salt_1',
    nowIso: NOW,
  });

  const blockedGate = evaluateAccountCreation(adminState, 'outsider@gmail.com');
  assert.equal(blockedGate.allowed, false);
  assert.match(blockedGate.reason ?? '', /not been authorized/i);

  assert.throws(() => {
    authenticateWithGoogle(adminState, {
      email: 'outsider@gmail.com',
      fullName: 'Outsider',
      nowIso: NOW,
    });
  }, /not been authorized/i);

  const { nextState: invitedState } = authorizeStaffEmail(adminState, 'admin@corp.com', {
    email: 'lead@corp.com',
    role: 'lead',
    department: 'Logistics',
    isImportant: true,
    nowIso: NOW,
  });

  const allowedGate = evaluateAccountCreation(invitedState, 'LEAD@corp.com');
  assert.equal(allowedGate.allowed, true);
  assert.equal(allowedGate.allowlistEntry?.role, 'lead');

  const { nextState: createdState, account } = createAuthorizedAccount(invitedState, {
    email: 'lead@corp.com',
    fullName: 'Arjun Patel',
    authProvider: 'password',
    passwordHash: 'lead_hash',
    salt: 'lead_salt',
    nowIso: NOW,
  });

  assert.equal(account.role, 'lead');
  assert.equal(account.isImportant, true);
  assert.equal(createdState.allowlist['lead@corp.com'].status, 'active');
});

test('non-admin roles cannot authorize or remove staff', () => {
  const initial = createEmptyAuthState();
  const { nextState: s1 } = claimFirstAdmin(initial, {
    email: 'admin@corp.com',
    fullName: 'Maya Lin',
    authProvider: 'password',
    passwordHash: 'h1',
    salt: 's1',
    nowIso: NOW,
  });
  const { nextState: s2 } = authorizeStaffEmail(s1, 'admin@corp.com', {
    email: 'worker@corp.com',
    role: 'employee',
    department: 'Field',
    isImportant: false,
    nowIso: NOW,
  });
  const { nextState: s3 } = createAuthorizedAccount(s2, {
    email: 'worker@corp.com',
    fullName: 'Sam Worker',
    authProvider: 'google',
    nowIso: NOW,
  });

  assert.throws(() => {
    authorizeStaffEmail(s3, 'worker@corp.com', {
      email: 'friend@corp.com',
      role: 'admin',
      department: 'Field',
      isImportant: false,
      nowIso: NOW,
    });
  }, /super admin or admin/i);

  assert.throws(() => {
    removeStaffMember(s3, 'worker@corp.com', 'admin@corp.com');
  }, /super admin or admin/i);
});

test('password authentication, password reset, role updates, and summary counts work accurately', () => {
  assert.equal(validatePasswordStrength('short').valid, false);
  assert.equal(validatePasswordStrength('allletters').valid, false);
  assert.equal(validatePasswordStrength('SecurePass1').valid, true);

  const initial = createEmptyAuthState();
  const { nextState: s1 } = claimFirstAdmin(initial, {
    email: 'admin@corp.com',
    fullName: 'Maya Lin',
    authProvider: 'password',
    passwordHash: 'h1',
    salt: 's1',
    nowIso: NOW,
  });
  const { nextState: s2 } = authorizeStaffEmail(s1, 'admin@corp.com', {
    email: 'emp@corp.com',
    role: 'employee',
    department: 'Ops',
    isImportant: false,
    nowIso: NOW,
  });
  const { nextState: s3 } = createAuthorizedAccount(s2, {
    email: 'emp@corp.com',
    fullName: 'Jordan Lee',
    authProvider: 'password',
    passwordHash: 'old_hash',
    salt: 'old_salt',
    nowIso: NOW,
  });

  const signedOut = signOutUser(s3);
  assert.equal(signedOut.currentUserEmail, null);

  assert.throws(() => {
    authenticatePasswordAccount(signedOut, 'emp@corp.com', 'wrong_hash', NOW);
  }, /incorrect password/i);

  const resetState = resetAccountPassword(signedOut, 'emp@corp.com', 'new_hash', 'new_salt');
  const { nextState: signedIn, account } = authenticatePasswordAccount(resetState, 'emp@corp.com', 'new_hash', NOW);
  assert.equal(account.role, 'employee');

  const promoted = updateStaffMember(signedIn, 'admin@corp.com', 'emp@corp.com', {
    role: 'lead',
    isImportant: true,
  });
  assert.equal(promoted.accounts['emp@corp.com'].role, 'lead');
  assert.equal(promoted.accounts['emp@corp.com'].isImportant, true);

  const summary = computeRoleSummary(promoted);
  assert.equal(summary.totalStaff, 2);
  assert.equal(summary.activeAccounts, 2);
  assert.equal(summary.pendingInvites, 0);
  assert.equal(summary.importantCount, 2);
  assert.equal(summary.byRole.super_admin, 1);
  assert.equal(summary.byRole.admin, 0);
  assert.equal(summary.byRole.lead, 1);
});

test('super admin seed authenticates with configured credentials and cannot be demoted or removed', async () => {
  const seeded = createDefaultSuperAdminState();
  assert.equal(seeded.bootstrap.adminClaimed, true);
  assert.equal(seeded.bootstrap.firstAdminEmail, SUPER_ADMIN_EMAIL);
  assert.equal(isSuperAdmin(seeded, SUPER_ADMIN_EMAIL), true);

  const superAdmin = seeded.accounts[SUPER_ADMIN_EMAIL];
  assert.ok(superAdmin?.salt);
  const computedHash = await hashPasswordWithSalt('Nishanth@2715', superAdmin.salt);
  assert.equal(computedHash, superAdmin.passwordHash);

  const { nextState: signedIn, account } = authenticatePasswordAccount(
    seeded,
    'NishanthV041@gmail.com',
    computedHash,
    NOW,
  );
  assert.equal(account.role, 'super_admin');
  assert.equal(account.emailNormalized, SUPER_ADMIN_EMAIL);

  const { nextState: withSecondAdmin } = authorizeStaffEmail(signedIn, SUPER_ADMIN_EMAIL, {
    email: 'admin2@corp.com',
    role: 'admin',
    department: 'Ops',
    isImportant: false,
    nowIso: NOW,
  });
  const { nextState: withSecondActive } = createAuthorizedAccount(withSecondAdmin, {
    email: 'admin2@corp.com',
    fullName: 'Second Admin',
    authProvider: 'google',
    nowIso: NOW,
  });

  assert.throws(() => {
    updateStaffMember(withSecondActive, 'admin2@corp.com', SUPER_ADMIN_EMAIL, {
      role: 'employee',
    });
  }, /super admin/i);

  assert.throws(() => {
    removeStaffMember(withSecondActive, 'admin2@corp.com', SUPER_ADMIN_EMAIL);
  }, /super admin/i);

  const upgraded = ensureSuperAdminState(createEmptyAuthState());
  assert.equal(upgraded.changed, true);
  assert.equal(isSuperAdmin(upgraded.state, SUPER_ADMIN_EMAIL), true);
  assert.equal(upgraded.state.accounts[SUPER_ADMIN_EMAIL]?.role, 'super_admin');
});
