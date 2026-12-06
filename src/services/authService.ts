import { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './supabase';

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

export async function signInWithGoogle(): Promise<AuthUser> {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env, or use Demo Team Access.',
    );
  }

  const redirectTo =
    typeof window !== 'undefined' ? window.location.origin : undefined;

  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo },
  });

  if (error) throw error;

  const current = await getCurrentAuthUser();
  if (!current) {
    throw new Error('Redirecting to Google Sign-In...');
  }
  return current;
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<AuthUser> {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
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
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: { full_name: name.trim() },
    },
  });
  if (error) throw error;
  return mapSupabaseUser(data.user);
}

export async function signOutSupabase(): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
