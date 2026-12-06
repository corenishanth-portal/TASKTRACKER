import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  RateLimitCooldown,
  RequestDeduplicator,
  formatUserFriendlyError,
  isRateLimitError,
  withExponentialBackoff,
} from '../utils/apiResilience';

const supabaseUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL || '').trim();
const supabaseAnonKey = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('YOUR_SUPABASE') &&
    !supabaseAnonKey.includes('YOUR_SUPABASE'),
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

const supabaseDedup = new RequestDeduplicator();
const supabaseCooldown = new RateLimitCooldown();

export function clampStr(val: string | undefined, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

export async function executeResilientSupabase<T>(
  dedupKey: string | null,
  operation: (client: SupabaseClient) => Promise<T>,
  contextLabel: string,
): Promise<T> {
  if (!supabase) {
    throw new Error('Supabase is not configured. Running in offline/demo mode.');
  }
  if (supabaseCooldown.isCoolingDown()) {
    throw new Error(formatUserFriendlyError({ status: 429 }));
  }

  const runWithBackoff = () =>
    withExponentialBackoff(() => operation(supabase), {
      maxRetries: 2,
      baseDelayMs: 600,
      maxDelayMs: 5000,
    });

  try {
    return dedupKey
      ? await supabaseDedup.run(dedupKey, runWithBackoff)
      : await runWithBackoff();
  } catch (error) {
    if (isRateLimitError(error)) {
      supabaseCooldown.trigger(15000);
    }
    const message =
      error instanceof Error
        ? error.message
        : error && typeof error === 'object' && typeof (error as { message?: unknown }).message === 'string'
          ? (error as { message: string }).message
          : String(error);
    console.error(`Supabase Error (${contextLabel}):`, message);
    throw error instanceof Error ? error : new Error(message);
  }
}

export async function testConnection(): Promise<boolean> {
  if (!supabase || supabaseCooldown.isCoolingDown()) {
    return false;
  }
  try {
    const { error } = await supabase.from('user').select('uid').limit(1);
    return !error;
  } catch {
    return false;
  }
}
