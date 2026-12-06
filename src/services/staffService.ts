import { UserProfile } from '../types/domain';
import { clampStr, executeResilientSupabase } from './supabase';

const SUPERADMIN_EMAIL = 'corenishanth@gmail.com';

export interface ProfileRow {
  uid: string;
  org_id?: string;
  name: string;
  email: string;
  phone: string;
  role: UserProfile['role'];
  staff_status: UserProfile['staffStatus'];
  avatar_url?: string | null;
  logout_allowed?: boolean;
  logout_requested?: boolean;
  created_at: string;
  updated_at: string;
}

export function rowToProfile(row: ProfileRow): UserProfile {
  return {
    uid: row.uid,
    orgId: row.org_id || 'default_org',
    name: row.name,
    email: row.email,
    phone: row.phone,
    role:
      row.email.toLowerCase() === SUPERADMIN_EMAIL ? 'superadmin' : row.role,
    staffStatus: row.staff_status,
    staffCategory: row.role === 'non_staff' ? 'non_teaching' : 'teaching',
    avatarUrl: row.avatar_url || undefined,
    logoutAllowed: Boolean(row.logout_allowed),
    logoutRequested: Boolean(row.logout_requested),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function fetchTeamProfiles(): Promise<UserProfile[]> {
  return executeResilientSupabase(
    'profiles:list',
    async (client) => {
      const { data, error } = await client
        .from('user')
        .select(
          'uid, org_id, name, email, phone, role, staff_status, avatar_url, logout_allowed, logout_requested, created_at, updated_at',
        )
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data as ProfileRow[]).map(rowToProfile);
    },
    'profiles:list',
  );
}

export async function syncUserProfile(profile: UserProfile): Promise<void> {
  const targetUid = clampStr(profile.uid, 128);
  const cleanEmail = clampStr(profile.email, 160).toLowerCase();
  const resolvedRole: UserProfile['role'] =
    cleanEmail === SUPERADMIN_EMAIL
      ? 'superadmin'
      : profile.role === 'superadmin'
        ? 'admin'
        : profile.role;

  await executeResilientSupabase(
    `user:write:${targetUid}`,
    async (client) => {
      const payload: Record<string, unknown> = {
        uid: targetUid,
        org_id: clampStr(profile.orgId, 64) || 'default_org',
        name: clampStr(profile.name, 100) || 'Member',
        email: cleanEmail,
        phone: clampStr(profile.phone, 24) || '+91 0000000000',
        role: resolvedRole,
        staff_status: profile.staffStatus,
        avatar_url: profile.avatarUrl || '',
        logout_allowed: Boolean(profile.logoutAllowed),
        logout_requested: Boolean(profile.logoutRequested),
      };

      const { data: existingByEmail } = await client
        .from('user')
        .select('uid')
        .ilike('email', cleanEmail)
        .limit(1)
        .maybeSingle();

      if (existingByEmail?.uid) {
        const { uid: _ignoreUid, ...updateFields } = payload;
        const { error } = await client
          .from('user')
          .update(updateFields)
          .eq('uid', existingByEmail.uid);
        if (error) throw error;
        return;
      }

      const { error } = await client
        .from('user')
        .upsert(payload, { onConflict: 'uid' });
      if (error) throw error;
    },
    `user/${targetUid}`,
  );
}

export async function deleteUserProfile(uid: string): Promise<void> {
  const targetUid = clampStr(uid, 128);
  await executeResilientSupabase(
    `user:delete:${targetUid}`,
    async (client) => {
      const { error } = await client.from('user').delete().eq('uid', targetUid);
      if (error) throw error;
    },
    `user/${targetUid}`,
  );
}
