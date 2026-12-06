import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './supabase';

WebBrowser.maybeCompleteAuthSession();

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
}

function mapSupabaseUser(user: User | null): AuthUser | null {
  if (!user) return null;
  const meta = user.user_metadata as Record<string, unknown> | undefined;
  const displayName =
    (typeof meta?.full_name === 'string' && meta.full_name) ||
    (typeof meta?.name === 'string' && meta.name) ||
    user.email?.split('@')[0] ||
    null;

  return {
    uid: user.id,
    email: user.email ?? null,
    displayName,
  };
}

export async function getCurrentAuthUser(): Promise<AuthUser | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return mapSupabaseUser(data.user);
}

export function onAuthStateChanged(
  callback: (user: AuthUser | null) => void,
): () => void {
  if (!supabase) {
    callback(null);
    return () => undefined;
  }

  void supabase.auth.getSession().then(({ data }) => {
    callback(mapSupabaseUser(data.session?.user ?? null));
  });

  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(mapSupabaseUser(session?.user ?? null));
  });

  return () => subscription.unsubscribe();
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<AuthUser> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to mobile/.env.',
    );
  }
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw error;
  const mapped = mapSupabaseUser(data.user);
  if (!mapped) throw new Error('Unable to resolve signed-in user.');
  return mapped;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  name: string,
): Promise<AuthUser | null> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to mobile/.env.',
    );
  }
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      data: { full_name: name.trim() },
    },
  });
  if (error) throw error;
  return mapSupabaseUser(data.user);
}

export async function signInWithGoogle(): Promise<AuthUser> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to mobile/.env, or use Workspace Access.',
    );
  }

  const redirectTo = Linking.createURL('auth/callback');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });

  if (error) throw error;
  if (!data?.url) throw new Error('Unable to start Google OAuth flow.');

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type === 'success' && result.url) {
    const parsed = Linking.parse(result.url);
    const code =
      typeof parsed.queryParams?.code === 'string'
        ? parsed.queryParams.code
        : null;
    if (code) {
      const { data: sessionData, error: exchangeErr } =
        await supabase.auth.exchangeCodeForSession(code);
      if (exchangeErr) throw exchangeErr;
      const mapped = mapSupabaseUser(sessionData.user);
      if (mapped) return mapped;
    }
  }

  const current = await getCurrentAuthUser();
  if (!current) {
    throw new Error('Google sign-in was cancelled or did not complete.');
  }
  return current;
}

export async function signOutSupabase(): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
