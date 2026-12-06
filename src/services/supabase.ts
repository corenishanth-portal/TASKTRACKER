import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  RateLimitCooldown,
  RequestDeduplicator,
  formatUserFriendlyError,
  isRateLimitError,
  withExponentialBackoff,
} from '../utils/apiResilience';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('YOUR_SUPABASE') &&
    !supabaseAnonKey.includes('YOUR_SUPABASE'),
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

const supabaseDedup = new RequestDeduplicator();
const supabaseCooldown = new RateLimitCooldown();

export function getSupabaseCooldownRemainingMs(): number {
  return supabaseCooldown.remainingMs();
}

export function clampStr(val: string | undefined, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

export async function executeResilientSupabase<T>(
  dedupKey: string | null,
  operation: (client: SupabaseClient) => Promise<T>,
  contextLabel: string,
): Promise<T> {
  if (!supabase) {
    throw new Error('Supabase is not configured. Running in local/demo mode.');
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
    await supabaseDedup.run('test:connection', () =>
      withExponentialBackoff(
        async () => {
          const { error } = await supabase.from('user').select('uid').limit(1);
          if (error) throw error;
          return true;
        },
        { maxRetries: 1, baseDelayMs: 600, maxDelayMs: 2000 },
      ),
    );
    return true;
  } catch (error) {
    if (isRateLimitError(error)) {
      supabaseCooldown.trigger(15000);
    }
    return false;
  }
}
