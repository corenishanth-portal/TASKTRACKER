import type { ActivityLogEntry } from '../core/activityTypes';
import { TaskTrackerAuthState, UserRole } from '../core/authEngine';
import type { HomeWorkspaceState, TitleAccent, WorkPriority, WorkStatus } from '../core/workTypes';
import type { TeamFormInput, WorkTeam } from '../core/teamTypes';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const rawText = await response.text();
  const contentType = response.headers.get('content-type') || '';
  let parsed: (T & { error?: string }) | null = null;

  if (rawText.trim()) {
    if (contentType.includes('application/json') || /^[\s]*[\[{]/.test(rawText)) {
      try {
        parsed = JSON.parse(rawText) as T & { error?: string };
      } catch {
        parsed = null;
      }
    }
  }

  if (!response.ok) {
    throw new Error(parsed?.error || `Request failed with status ${response.status}`);
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error(
      `Invalid API response from ${url}. Restart the backend server if routes were updated.`,
    );
  }

  return parsed;
}

export async function fetchAuthState(): Promise<TaskTrackerAuthState> {
  const data = await requestJson<{ state: TaskTrackerAuthState }>('/api/auth/state');
  return data.state;
}

export async function signInApi(email: string, password: string): Promise<TaskTrackerAuthState> {
  const data = await requestJson<{ state: TaskTrackerAuthState }>('/api/auth/signin', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  return data.state;
}

export async function createAccountApi(input: {
  email: string;
  fullName: string;
  password: string;
}): Promise<TaskTrackerAuthState> {
  const data = await requestJson<{ state: TaskTrackerAuthState }>('/api/auth/create-account', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.state;
}

export async function googleAuthApi(email: string, fullName: string): Promise<TaskTrackerAuthState> {
  const data = await requestJson<{ state: TaskTrackerAuthState }>('/api/auth/google', {
    method: 'POST',
    body: JSON.stringify({ email, fullName }),
  });
  return data.state;
}

export async function resetPasswordApi(email: string, newPassword: string): Promise<TaskTrackerAuthState> {
  const data = await requestJson<{ state: TaskTrackerAuthState }>('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ email, newPassword }),
  });
  return data.state;
}

export async function claimFirstAdminApi(input: {
  email: string;
  fullName: string;
  password: string;
}): Promise<TaskTrackerAuthState> {
  const data = await requestJson<{ state: TaskTrackerAuthState }>('/api/auth/claim-first-admin', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.state;
}

export async function signOutApi(): Promise<TaskTrackerAuthState> {
  const data = await requestJson<{ state: TaskTrackerAuthState }>('/api/auth/signout', {
    method: 'POST',
  });
  return data.state;
}

export async function authorizeStaffApi(input: {
  email: string;
  role: UserRole;
  department: string;
  isImportant: boolean;
}): Promise<TaskTrackerAuthState> {
  const data = await requestJson<{ state: TaskTrackerAuthState }>('/api/staff/authorize', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.state;
}

export async function updateStaffApi(
  targetEmail: string,
  patch: { role?: UserRole; department?: string; isImportant?: boolean },
): Promise<TaskTrackerAuthState> {
  const data = await requestJson<{ state: TaskTrackerAuthState }>(
    `/api/staff/${encodeURIComponent(targetEmail)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(patch),
    },
  );
  return data.state;
}

export async function removeStaffApi(targetEmail: string): Promise<TaskTrackerAuthState> {
  const data = await requestJson<{ state: TaskTrackerAuthState }>(
    `/api/staff/${encodeURIComponent(targetEmail)}`,
    {
      method: 'DELETE',
    },
  );
  return data.state;
}

export async function fetchWorkspaceApi(): Promise<HomeWorkspaceState> {
  const data = await requestJson<{ workspace: HomeWorkspaceState }>('/api/workspace');
  return data.workspace;
}

export async function createWorkTitleApi(input: {
  name: string;
  description?: string;
  accent?: TitleAccent;
}): Promise<HomeWorkspaceState> {
  const data = await requestJson<{ workspace: HomeWorkspaceState }>('/api/titles', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.workspace;
}

export async function updateWorkTitleApi(
  titleId: string,
  patch: { name?: string; description?: string; accent?: TitleAccent },
): Promise<HomeWorkspaceState> {
  const data = await requestJson<{ workspace: HomeWorkspaceState }>(
    `/api/titles/${encodeURIComponent(titleId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(patch),
    },
  );
  return data.workspace;
}

export async function deleteWorkTitleApi(titleId: string): Promise<HomeWorkspaceState> {
  const data = await requestJson<{ workspace: HomeWorkspaceState }>(
    `/api/titles/${encodeURIComponent(titleId)}`,
    {
      method: 'DELETE',
    },
  );
  return data.workspace;
}

export async function createWorkItemApi(input: {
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
}): Promise<HomeWorkspaceState> {
  const data = await requestJson<{ workspace: HomeWorkspaceState }>('/api/works', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.workspace;
}

export async function updateWorkItemApi(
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
): Promise<HomeWorkspaceState> {
  const data = await requestJson<{ workspace: HomeWorkspaceState }>(
    `/api/works/${encodeURIComponent(workId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(patch),
    },
  );
  return data.workspace;
}

export async function deleteWorkItemApi(workId: string): Promise<HomeWorkspaceState> {
  const data = await requestJson<{ workspace: HomeWorkspaceState }>(
    `/api/works/${encodeURIComponent(workId)}`,
    {
      method: 'DELETE',
    },
  );
  return data.workspace;
}

export async function fetchTeamsApi(): Promise<WorkTeam[]> {
  const data = await requestJson<{ teams: WorkTeam[] }>('/api/teams');
  return data.teams;
}

export async function createTeamApi(input: TeamFormInput): Promise<WorkTeam[]> {
  const data = await requestJson<{ teams: WorkTeam[] }>('/api/teams', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return data.teams;
}

export async function updateTeamApi(
  teamId: string,
  patch: Partial<TeamFormInput>,
): Promise<WorkTeam[]> {
  const data = await requestJson<{ teams: WorkTeam[] }>(
    `/api/teams/${encodeURIComponent(teamId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(patch),
    },
  );
  return data.teams;
}

export async function deleteTeamApi(teamId: string): Promise<WorkTeam[]> {
  const data = await requestJson<{ teams: WorkTeam[] }>(
    `/api/teams/${encodeURIComponent(teamId)}`,
    {
      method: 'DELETE',
    },
  );
  return data.teams;
}

export async function fetchActivityLogsApi(options?: {
  category?: string;
  limit?: number;
}): Promise<ActivityLogEntry[]> {
  const params = new URLSearchParams();
  if (options?.category && options.category !== 'all') {
    params.set('category', options.category);
  }
  if (options?.limit) {
    params.set('limit', String(options.limit));
  }
  const qs = params.toString();
  const data = await requestJson<{ logs: ActivityLogEntry[] }>(
    `/api/activity${qs ? `?${qs}` : ''}`,
  );
  return Array.isArray(data.logs) ? data.logs : [];
}
