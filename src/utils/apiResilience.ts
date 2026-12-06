export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  jitterRatio?: number;
  sleep?: (ms: number) => Promise<void>;
  onRetry?: (attempt: number, delayMs: number, error: unknown) => void;
}

const DEFAULT_SLEEP = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

function extractStatusCode(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null;
  const errObj = error as Record<string, unknown>;
  const direct = errObj.status ?? errObj.statusCode ?? errObj.code;
  if (typeof direct === 'number' && Number.isFinite(direct)) {
    return direct;
  }
  if (errObj.response && typeof errObj.response === 'object') {
    const respStatus = (errObj.response as Record<string, unknown>).status;
    if (typeof respStatus === 'number' && Number.isFinite(respStatus)) {
      return respStatus;
    }
  }
  return null;
}

function extractErrorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object') {
    const obj = error as Record<string, unknown>;
    if (typeof obj.message === 'string') return obj.message;
    if (typeof obj.code === 'string') return obj.code;
    try {
      return JSON.stringify(error);
    } catch {
      return String(error);
    }
  }
  return String(error ?? '');
}

/**
 * Detects HTTP 429 / quota / rate-limit errors across Fetch, Gemini SDK, and Firebase.
 */
export function isRateLimitError(error: unknown): boolean {
  const status = extractStatusCode(error);
  if (status === 429) return true;

  const text = extractErrorText(error).toLowerCase();
  return (
    text.includes('429') ||
    text.includes('rate exceeded') ||
    text.includes('rate limit') ||
    text.includes('too many requests') ||
    text.includes('resource_exhausted') ||
    text.includes('resource-exhausted') ||
    text.includes('quota exceeded')
  );
}

/**
 * Determines whether a failed request is transient and safe to retry with backoff.
 * Non-retryable client/auth errors (400, 401, 403, 404, permission-denied) fail immediately.
 */
export function isRetryableError(error: unknown): boolean {
  if (isRateLimitError(error)) return true;

  const status = extractStatusCode(error);
  if (status !== null) {
    if (status === 408 || status === 425 || (status >= 500 && status <= 599)) {
      return true;
    }
    if (status >= 400 && status < 500) {
      return false;
    }
  }

  const text = extractErrorText(error).toLowerCase();
  if (
    text.includes('permission-denied') ||
    text.includes('permission_denied') ||
    text.includes('unauthenticated') ||
    text.includes('api_key_invalid') ||
    text.includes('invalid-argument') ||
    text.includes('not_found') ||
    text.includes('not-found')
  ) {
    return false;
  }

  return (
    text.includes('unavailable') ||
    text.includes('deadline-exceeded') ||
    text.includes('aborted') ||
    text.includes('network') ||
    text.includes('timeout') ||
    text.includes('econnreset')
  );
}

/**
 * Extracts Retry-After wait time in ms if present on an error or Response headers.
 */
export function parseRetryAfterMs(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null;
  const obj = error as Record<string, unknown>;
  const headers =
    (obj.headers as { get?: (name: string) => string | null } | undefined) ||
    ((obj.response as Record<string, unknown> | undefined)?.headers as
      | { get?: (name: string) => string | null }
      | undefined);

  let raw: string | null = null;
  if (headers && typeof headers.get === 'function') {
    raw = headers.get('retry-after') || headers.get('Retry-After');
  } else if (typeof obj.retryAfterSeconds === 'number') {
    return Math.max(0, obj.retryAfterSeconds * 1000);
  }

  if (!raw) return null;
  const numeric = Number(raw);
  if (Number.isFinite(numeric) && numeric >= 0) {
    return Math.round(numeric * 1000);
  }
  const dateMs = Date.parse(raw);
  if (!Number.isNaN(dateMs)) {
    return Math.max(0, dateMs - Date.now());
  }
  return null;
}

/**
 * Computes capped exponential backoff delay with jitter.
 */
export function computeBackoffDelayMs(
  attempt: number,
  baseDelayMs: number = 800,
  maxDelayMs: number = 15000,
  jitterRatio: number = 0.25,
  randomFn: () => number = Math.random,
): number {
  const safeAttempt = Math.max(0, attempt);
  const exp = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, safeAttempt));
  const jitterSpan = exp * Math.max(0, Math.min(1, jitterRatio));
  const offset = (randomFn() * 2 - 1) * jitterSpan;
  return Math.max(100, Math.round(Math.min(maxDelayMs, exp + offset)));
}

/**
 * Executes an async operation with bounded exponential backoff on transient / 429 errors.
 * Guarantees termination (never loops infinitely).
 */
export async function withExponentialBackoff<T>(
  operation: () => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const maxRetries = Math.max(0, Math.min(5, options.maxRetries ?? 3));
  const baseDelayMs = Math.max(100, options.baseDelayMs ?? 800);
  const maxDelayMs = Math.max(baseDelayMs, options.maxDelayMs ?? 15000);
  const jitterRatio = options.jitterRatio ?? 0.25;
  const sleep = options.sleep ?? DEFAULT_SLEEP;

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt >= maxRetries || !isRetryableError(error)) {
        throw error;
      }
      const retryAfter = parseRetryAfterMs(error);
      const computed = computeBackoffDelayMs(attempt, baseDelayMs, maxDelayMs, jitterRatio);
      const delayMs =
        retryAfter !== null ? Math.min(maxDelayMs, Math.max(computed, retryAfter)) : computed;
      options.onRetry?.(attempt + 1, delayMs, error);
      await sleep(delayMs);
    }
  }
  throw lastError;
}

/**
 * Deduplicates concurrent in-flight async calls sharing the same key
 * so duplicate clicks or overlapping effects only execute once.
 */
export class RequestDeduplicator {
  private readonly inFlight = new Map<string, Promise<unknown>>();

  run<T>(key: string, task: () => Promise<T>): Promise<T> {
    const existing = this.inFlight.get(key) as Promise<T> | undefined;
    if (existing) {
      return existing;
    }

    const promise = task().finally(() => {
      if (this.inFlight.get(key) === promise) {
        this.inFlight.delete(key);
      }
    });

    this.inFlight.set(key, promise);
    return promise;
  }

  hasInFlight(key: string): boolean {
    return this.inFlight.has(key);
  }

  get activeCount(): number {
    return this.inFlight.size;
  }
}

/**
 * Circuit-breaker cooldown tracker to stop sending redundant requests
 * immediately after hitting HTTP 429 / quota exhaustion.
 */
export class RateLimitCooldown {
  private cooldownUntilMs = 0;

  constructor(private readonly nowFn: () => number = Date.now) {}

  isCoolingDown(): boolean {
    return this.nowFn() < this.cooldownUntilMs;
  }

  remainingMs(): number {
    return Math.max(0, this.cooldownUntilMs - this.nowFn());
  }

  trigger(durationMs: number = 15000): void {
    const nextUntil = this.nowFn() + Math.max(1000, durationMs);
    if (nextUntil > this.cooldownUntilMs) {
      this.cooldownUntilMs = nextUntil;
    }
  }

  reset(): void {
    this.cooldownUntilMs = 0;
  }
}

/**
 * Compacts text and caps maximum length before any API call to minimize token usage.
 */
export function compactTextForApi(input: string, maxChars: number = 4000): string {
  const normalized = (input || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (normalized.length <= maxChars) {
    return normalized;
  }
  return `${normalized.slice(0, Math.max(0, maxChars - 3)).trimEnd()}...`;
}

/**
 * Translates raw technical / JSON / HTTP 429 errors into clear user-facing messages.
 */
export function formatUserFriendlyError(error: unknown): string {
  if (isRateLimitError(error)) {
    return 'Too many requests right now (Rate Limit 429). Please wait a few seconds before trying again—your local workspace changes remain safely saved.';
  }

  const raw = extractErrorText(error).trim();
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('gemini_api_key')) {
    return 'API configuration is missing or invalid. Check GEMINI_API_KEY in Settings > Secrets.';
  }

  if (lower.includes('permission-denied') || lower.includes('permission_denied')) {
    return 'Cloud sync permission denied for this account. You can keep working locally or sign in with an authorized account.';
  }

  if (lower.includes('the client is offline') || lower.includes('network') || lower.includes('failed to fetch')) {
    return 'Network connection is temporarily unavailable. Your changes are saved locally and will work offline.';
  }

  if (lower.includes('popup-closed-by-user') || lower.includes('cancelled-popup-request')) {
    return 'Google sign-in popup was closed. Select a profile below or try signing in again.';
  }

  if (raw.startsWith('{') && raw.includes('"error"')) {
    try {
      const parsed = JSON.parse(raw) as { error?: string; operationType?: string };
      if (parsed.error) {
        return formatUserFriendlyError(parsed.error);
      }
    } catch {
      // Fall through to generic cleanup
    }
  }

  return raw || 'An unexpected issue occurred. Your local workspace data is preserved.';
}
