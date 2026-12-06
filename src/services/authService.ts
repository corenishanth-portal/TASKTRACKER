import { isSupabaseConfigured, supabase } from './supabase';

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoUrl?: string | null;
}

const AUTH_STORAGE_KEY = 'tasktrack_direct_auth_user_v1';
const googleClientId = (
  import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined
)?.trim() || '';

let authListeners: Array<(user: AuthUser | null) => void> = [];

function notifyListeners(user: AuthUser | null) {
  authListeners.forEach((cb) => cb(user));
}

function readPersistedAuthUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

function writePersistedAuthUser(user: AuthUser | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (user) {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

async function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') return;
  const w = window as unknown as { google?: { accounts?: { oauth2?: unknown } } };
  if (w.google?.accounts?.oauth2) return;

  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () =>
        reject(new Error('Failed to load Google Identity Services.')),
      );
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error('Failed to load Google Identity Services.'));
    document.head.appendChild(script);
  });
}

export async function getCurrentAuthUser(): Promise<AuthUser | null> {
  return readPersistedAuthUser();
}

export function onAuthStateChanged(
  callback: (user: AuthUser | null) => void,
): () => void {
  authListeners.push(callback);
  callback(readPersistedAuthUser());
  return () => {
    authListeners = authListeners.filter((cb) => cb !== callback);
  };
}

export async function signInWithGoogle(): Promise<AuthUser> {
  if (!googleClientId || googleClientId.includes('YOUR_GOOGLE_CLIENT_ID')) {
    throw new Error(
      'Google OAuth Client ID is not configured. Set VITE_GOOGLE_CLIENT_ID in .env and Vercel Environment Variables.',
    );
  }

  await loadGoogleIdentityScript();

  const w = window as unknown as {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (cfg: {
            client_id: string;
            scope: string;
            callback: (resp: {
              access_token?: string;
              error?: string;
              error_description?: string;
            }) => void;
          }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
        };
      };
    };
  };

  const oauth2 = w.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google OAuth client failed to initialize.');
  }

  const accessToken = await new Promise<string>((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: googleClientId,
      scope: 'openid email profile',
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(
            new Error(
              resp.error_description || resp.error || 'Google sign-in cancelled.',
            ),
          );
          return;
        }
        resolve(resp.access_token);
      },
    });
    client.requestAccessToken({ prompt: 'select_account' });
  });

  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error('Failed to fetch Google user profile.');
  }
  const info = (await res.json()) as {
    sub: string;
    email?: string;
    name?: string;
    picture?: string;
  };

  const authUser: AuthUser = {
    uid: `google_${info.sub}`,
    email: info.email ? info.email.toLowerCase() : null,
    displayName: info.name || info.email?.split('@')[0] || 'Team Member',
    photoUrl: info.picture || null,
  };

  writePersistedAuthUser(authUser);
  notifyListeners(authUser);
  return authUser;
}

export async function signInWithEmail(
  email: string,
  _password: string,
): Promise<AuthUser> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) {
    throw new Error('Please enter your registered email.');
  }

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('user')
      .select('uid, name, email, avatar_url')
      .ilike('email', cleanEmail)
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    if (!data && cleanEmail !== 'corenishanth@gmail.com') {
      throw new Error(
        'This account is not authorized. Please contact your Admin or Superadmin for workspace access.',
      );
    }

    const authUser: AuthUser = {
      uid: data?.uid || `user_${Date.now().toString(36)}`,
      email: cleanEmail,
      displayName: data?.name || cleanEmail.split('@')[0],
      photoUrl: data?.avatar_url || null,
    };
    writePersistedAuthUser(authUser);
    notifyListeners(authUser);
    return authUser;
  }

  const authUser: AuthUser = {
    uid: `local_${cleanEmail}`,
    email: cleanEmail,
    displayName: cleanEmail.split('@')[0],
  };
  writePersistedAuthUser(authUser);
  notifyListeners(authUser);
  return authUser;
}

export async function signOutSupabase(): Promise<void> {
  writePersistedAuthUser(null);
  notifyListeners(null);
}
