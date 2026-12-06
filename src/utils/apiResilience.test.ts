import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RateLimitCooldown,
  RequestDeduplicator,
  compactTextForApi,
  computeBackoffDelayMs,
  formatUserFriendlyError,
  isRateLimitError,
  isRetryableError,
  parseRetryAfterMs,
  withExponentialBackoff,
} from './apiResilience';

test('isRateLimitError and isRetryableError classify 429, transient, and fatal errors accurately', () => {
  assert.equal(isRateLimitError({ status: 429, message: 'Too Many Requests' }), true);
  assert.equal(isRateLimitError(new Error('RESOURCE_EXHAUSTED: Rate Exceeded')), true);
  assert.equal(isRateLimitError(new Error('permission-denied')), false);

  assert.equal(isRetryableError({ status: 429 }), true);
  assert.equal(isRetryableError({ status: 503 }), true);
  assert.equal(isRetryableError(new Error('Service unavailable')), true);
  assert.equal(isRetryableError({ status: 403, message: 'PERMISSION_DENIED' }), false);
  assert.equal(isRetryableError({ status: 400, message: 'API_KEY_INVALID' }), false);
});

test('parseRetryAfterMs parses numeric seconds headers and computes capped backoff', () => {
  const errWithHeader = {
    status: 429,
    headers: { get: (k: string) => (k.toLowerCase() === 'retry-after' ? '3' : null) },
  };
  assert.equal(parseRetryAfterMs(errWithHeader), 3000);
  assert.equal(computeBackoffDelayMs(0, 500, 5000, 0, () => 0.5), 500);
  assert.equal(computeBackoffDelayMs(3, 500, 3000, 0, () => 0.5), 3000);
});

test('withExponentialBackoff retries transient 429 errors up to maxRetries and stops cleanly', async () => {
  const slept: number[] = [];
  let attempts = 0;
  const result = await withExponentialBackoff(
    async () => {
      attempts += 1;
      if (attempts < 3) {
        const err = new Error('HTTP 429 Rate Exceeded');
        (err as Error & { status?: number }).status = 429;
        throw err;
      }
      return 'ok';
    },
    {
      maxRetries: 3,
      baseDelayMs: 200,
      maxDelayMs: 2000,
      jitterRatio: 0,
      sleep: async (ms) => {
        slept.push(ms);
      },
    },
  );

  assert.equal(result, 'ok');
  assert.equal(attempts, 3);
  assert.equal(slept.length, 2);

  // Non-retryable 403 must fail on attempt 1 without sleeping or looping
  let fatalAttempts = 0;
  await assert.rejects(
    () =>
      withExponentialBackoff(
        async () => {
          fatalAttempts += 1;
          const err = new Error('PERMISSION_DENIED');
          (err as Error & { status?: number }).status = 403;
          throw err;
        },
        { maxRetries: 3, sleep: async () => undefined },
      ),
    /PERMISSION_DENIED/,
  );
  assert.equal(fatalAttempts, 1);

  // Exhausted retries must stop at maxRetries + 1 attempts (never infinite loop)
  let cappedAttempts = 0;
  await assert.rejects(
    () =>
      withExponentialBackoff(
        async () => {
          cappedAttempts += 1;
          throw new Error('429 Too Many Requests');
        },
        { maxRetries: 2, sleep: async () => undefined },
      ),
    /429/,
  );
  assert.equal(cappedAttempts, 3);
});

test('RequestDeduplicator merges concurrent identical requests into one execution', async () => {
  const dedup = new RequestDeduplicator();
  let calls = 0;
  const task = async () => {
    calls += 1;
    await new Promise((r) => setTimeout(r, 10));
    return `res_${calls}`;
  };

  const [a, b, c] = await Promise.all([
    dedup.run('work:w1', task),
    dedup.run('work:w1', task),
    dedup.run('work:w1', task),
  ]);

  assert.equal(calls, 1);
  assert.equal(a, 'res_1');
  assert.equal(b, 'res_1');
  assert.equal(c, 'res_1');
  assert.equal(dedup.activeCount, 0);
});

test('RateLimitCooldown blocks requests during cooldown and resets after window', () => {
  let now = 1000;
  const cooldown = new RateLimitCooldown(() => now);
  assert.equal(cooldown.isCoolingDown(), false);

  cooldown.trigger(5000);
  assert.equal(cooldown.isCoolingDown(), true);
  assert.equal(cooldown.remainingMs(), 5000);

  now += 5001;
  assert.equal(cooldown.isCoolingDown(), false);
  assert.equal(cooldown.remainingMs(), 0);
});

test('compactTextForApi and formatUserFriendlyError optimize payloads and sanitize messages', () => {
  const compacted = compactTextForApi('  Hello   world \n\n\n\n Next   line  ', 25);
  assert.equal(compacted.length <= 25, true);
  assert.equal(compacted.includes('   '), false);

  const friendly429 = formatUserFriendlyError(new Error('HTTP 429 RESOURCE_EXHAUSTED'));
  assert.match(friendly429, /Rate Limit 429/i);

  const firestoreJsonErr = new Error(
    JSON.stringify({ error: 'Missing or insufficient permissions (permission-denied)' }),
  );
  const friendlyPerm = formatUserFriendlyError(firestoreJsonErr);
  assert.match(friendlyPerm, /permission denied/i);
});
