import { TaskTrackerAuthState, UserRole } from '../core/authEngine';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || `Request failed with status ${response.status}`);
  }
  return data;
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
