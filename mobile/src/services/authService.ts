import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { isSupabaseConfigured, supabase } from './supabase';

WebBrowser.maybeCompleteAuthSession();

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoUrl?: string | null;
}

const MOBILE_AUTH_KEY = 'tasktrack_mobile_direct_auth_v1';
const googleClientId = (process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || '').trim();

let authListeners: Array<(user: AuthUser | null) => void> = [];

function notifyListeners(user: AuthUser | null) {
  authListeners.forEach((cb) => cb(user));
}

export async function getCurrentAuthUser(): Promise<AuthUser | null> {
  try {
    const raw = await AsyncStorage.getItem(MOBILE_AUTH_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

async function savePersistedUser(user: AuthUser | null): Promise<void> {
  if (user) {
    await AsyncStorage.setItem(MOBILE_AUTH_KEY, JSON.stringify(user));
  } else {
    await AsyncStorage.removeItem(MOBILE_AUTH_KEY);
  }
  notifyListeners(user);
}

export function onAuthStateChanged(
  callback: (user: AuthUser | null) => void,
): () => void {
  authListeners.push(callback);
  void getCurrentAuthUser().then((u) => callback(u));
  return () => {
    authListeners = authListeners.filter((cb) => cb !== callback);
  };
}

export async function signInWithGoogle(): Promise<AuthUser> {
  if (!googleClientId || googleClientId.includes('YOUR_GOOGLE_CLIENT_ID')) {
    throw new Error(
      'Google OAuth Client ID is not configured. Add EXPO_PUBLIC_GOOGLE_CLIENT_ID to mobile/.env.',
    );
  }

  const redirectTo = Linking.createURL('auth/callback');
  const authUrl =
    'https://accounts.google.com/o/oauth2/v2/auth?' +
    new URLSearchParams({
      client_id: googleClientId,
      redirect_uri: redirectTo,
      response_type: 'token',
      scope: 'openid email profile',
      prompt: 'select_account',
    }).toString();

  const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectTo);
  if (result.type !== 'success' || !result.url) {
    throw new Error('Google sign-in was cancelled.');
  }

  const hashPart = result.url.split('#')[1] || '';
  const params = new URLSearchParams(hashPart);
  const accessToken = params.get('access_token');
  if (!accessToken) {
    throw new Error('No access token returned from Google OAuth.');
  }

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

  const user: AuthUser = {
    uid: `google_${info.sub}`,
    email: info.email ? info.email.toLowerCase() : null,
    displayName: info.name || info.email?.split('@')[0] || 'Team Member',
    photoUrl: info.picture || null,
  };

  await savePersistedUser(user);
  return user;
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

    const user: AuthUser = {
      uid: data?.uid || `user_${Date.now().toString(36)}`,
      email: cleanEmail,
      displayName: data?.name || cleanEmail.split('@')[0],
      photoUrl: data?.avatar_url || null,
    };
    await savePersistedUser(user);
    return user;
  }

  const user: AuthUser = {
    uid: `local_${cleanEmail}`,
    email: cleanEmail,
    displayName: cleanEmail.split('@')[0],
  };
  await savePersistedUser(user);
  return user;
}

export async function signUpWithEmail(
  _email: string,
  _password: string,
  _name: string,
): Promise<AuthUser | null> {
  throw new Error(
    'Self-registration is disabled. Ask Superadmin or an Admin to add your account in the "user" table.',
  );
}

export async function signOutSupabase(): Promise<void> {
  await savePersistedUser(null);
}
