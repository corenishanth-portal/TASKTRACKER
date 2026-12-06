import { UserProfile } from '../types/domain';
import { clampStr, executeResilientSupabase } from './supabase';

const SUPERADMIN_EMAIL = 'corenishanth@gmail.com';

export interface ProfileRow {
  uid: string;
  org_id?: string;
  auth_id?: string | null;
  name: string;
  email: string;
  phone: string;
  role: UserProfile['role'];
  staff_status: UserProfile['staffStatus'];
  staff_category?: UserProfile['staffCategory'];
  is_next_important_lead?: boolean;
  lead_id?: string | null;
  department?: string | null;
  avatar_url?: string | null;
  logout_allowed?: boolean;
  logout_requested?: boolean;
  logout_requested_at?: string | null;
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
    role: row.role,
    staffStatus: row.staff_status,
    staffCategory: row.staff_category || 'non_teaching',
    isNextImportantLead: Boolean(row.is_next_important_lead),
    leadId: row.lead_id || undefined,
    department: row.department || undefined,
    avatarUrl: row.avatar_url || undefined,
    logoutAllowed: Boolean(row.logout_allowed),
    logoutRequested: Boolean(row.logout_requested),
    logoutRequestedAt: row.logout_requested_at || undefined,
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
        .select('*')
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data as ProfileRow[]).map(rowToProfile);
    },
    'profiles:list',
  );
}

export async function syncUserProfile(profile: UserProfile): Promise<void> {
  const targetUid = clampStr(profile.uid, 128);
  const resolvedCategory =
    profile.staffCategory === 'teaching' ? 'teaching' : 'non_teaching';

  await executeResilientSupabase(
    `user:write:${targetUid}`,
    async (client) => {
      const {
        data: { user },
      } = await client.auth.getUser();
      const isSuperadminCaller =
        user?.email?.toLowerCase() === SUPERADMIN_EMAIL;

      const payload: Record<string, unknown> = {
        uid: targetUid,
        org_id: clampStr(profile.orgId, 64) || 'default_org',
        name: clampStr(profile.name, 100) || 'Member',
        email: clampStr(profile.email, 160),
        phone: clampStr(profile.phone, 24) || '+91 0000000000',
        staff_status: profile.staffStatus,
        staff_category: resolvedCategory,
        department: clampStr(profile.department, 80),
        avatar_url: profile.avatarUrl || '',
        logout_allowed: Boolean(profile.logoutAllowed),
        logout_requested: Boolean(profile.logoutRequested),
        logout_requested_at: profile.logoutRequestedAt || null,
      };

      if (user?.id && user.id === targetUid) {
        payload.auth_id = user.id;
      }

      if (isSuperadminCaller) {
        payload.role = profile.role;
        payload.is_next_important_lead = Boolean(profile.isNextImportantLead);
        payload.lead_id = clampStr(profile.leadId, 128);
      } else if (profile.role !== 'admin') {
        payload.role = profile.role;
        payload.is_next_important_lead = Boolean(profile.isNextImportantLead);
        payload.lead_id = clampStr(profile.leadId, 128);
      }

      const cleanEmail = clampStr(profile.email, 160).toLowerCase();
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
