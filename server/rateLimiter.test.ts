import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  FileRateLimitStore,
  UpstashRedisRateLimitStore,
  hashClientIp,
} from './rateLimiter';

async function withTempStorePath(fn: (filePath: string) => Promise<void>) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'rizzume-rl-'));
  const filePath = path.join(dir, 'rate-limits.json');
  try {
    await fn(filePath);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

test('FileRateLimitStore enforces per-IP limits and survives simulated server restart', async () => {
  await withTempStorePath(async (filePath) => {
    const nowMs = Date.UTC(2026, 11, 21, 10, 0, 0);
    const dayKey = '2026-12-21';
    const rawIp = '203.0.113.42';
    const hashedIp = hashClientIp(rawIp, dayKey, 'test-salt');

    // Instance 1 (before restart): allow 2 requests
    const storeBefore = new FileRateLimitStore(filePath);
    const r1 = await storeBefore.consume({
      bucket: 'ai',
      hashedIp,
      limit: 2,
      windowMs: 60_000,
      countDailyCap: true,
      dailyCap: 10,
      nowMs,
    });
    const r2 = await storeBefore.consume({
      bucket: 'ai',
      hashedIp,
      limit: 2,
      windowMs: 60_000,
      countDailyCap: true,
      dailyCap: 10,
      nowMs,
    });
    assert.equal(r1.allowed, true);
    assert.equal(r1.remaining, 1);
    assert.equal(r2.allowed, true);
    assert.equal(r2.remaining, 0);

    // Raw IP MUST NEVER appear on disk
    const persistedRaw = await fs.readFile(filePath, 'utf8');
    assert.equal(persistedRaw.includes(rawIp), false);
    assert.equal(persistedRaw.includes(hashedIp), true);

    // Instance 2 (after restart): 3rd request from same IP is blocked immediately
    const storeAfter = new FileRateLimitStore(filePath);
    const r3 = await storeAfter.consume({
      bucket: 'ai',
      hashedIp,
      limit: 2,
      windowMs: 60_000,
      countDailyCap: true,
      dailyCap: 10,
      nowMs: nowMs + 5_000,
    });
    assert.equal(r3.allowed, false);
    assert.equal(r3.reason, 'IP_RATE_LIMITED');
    assert.ok(r3.retryAfterSec >= 50);

    // After window expires, same IP can go again
    const r4 = await storeAfter.consume({
      bucket: 'ai',
      hashedIp,
      limit: 2,
      windowMs: 60_000,
      countDailyCap: true,
      dailyCap: 10,
      nowMs: nowMs + 61_000,
    });
    assert.equal(r4.allowed, true);
    assert.equal(r4.dailyRemaining, 7);
  });
});

test('FileRateLimitStore enforces global UTC daily cap across different IPs and resets next day', async () => {
  await withTempStorePath(async (filePath) => {
    const store = new FileRateLimitStore(filePath);
    const day1 = Date.UTC(2026, 11, 21, 23, 50, 0);
    const day2 = Date.UTC(2026, 11, 22, 0, 5, 0);

    const ipA = hashClientIp('198.51.100.1', '2026-12-21', 'test-salt');
    const ipB = hashClientIp('198.51.100.2', '2026-12-21', 'test-salt');
    const ipC = hashClientIp('198.51.100.3', '2026-12-21', 'test-salt');

    assert.equal(
      (await store.consume({ bucket: 'ai', hashedIp: ipA, limit: 5, windowMs: 60_000, countDailyCap: true, dailyCap: 2, nowMs: day1 })).allowed,
      true,
    );
    assert.equal(
      (await store.consume({ bucket: 'ai', hashedIp: ipB, limit: 5, windowMs: 60_000, countDailyCap: true, dailyCap: 2, nowMs: day1 })).allowed,
      true,
    );

    // Different IP still blocked because global daily cap (2) is reached
    const blocked = await store.consume({
      bucket: 'ai',
      hashedIp: ipC,
      limit: 5,
      windowMs: 60_000,
      countDailyCap: true,
      dailyCap: 2,
      nowMs: day1,
    });
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.reason, 'DAILY_CAP_REACHED');
    assert.equal(blocked.dailyRemaining, 0);

    // Next UTC day resets the global cap
    const nextDay = await store.consume({
      bucket: 'ai',
      hashedIp: ipC,
      limit: 5,
      windowMs: 60_000,
      countDailyCap: true,
      dailyCap: 2,
      nowMs: day2,
    });
    assert.equal(nextDay.allowed, true);
    assert.equal(nextDay.dailyRemaining, 1);
  });
});

test('UpstashRedisRateLimitStore uses REST pipeline for multi-instance scaling', async () => {
  const originalFetch = globalThis.fetch;
  let capturedUrl = '';
  let capturedAuth = '';
  let capturedBody = '';

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    capturedUrl = String(input);
    const headers = init?.headers as Record<string, string> | undefined;
    capturedAuth = headers?.Authorization ?? '';
    capturedBody = String(init?.body ?? '');
    return new Response(
      JSON.stringify([{ result: 3 }, { result: 1 }, { result: 251 }, { result: 1 }]),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }) as typeof fetch;

  try {
    const store = new UpstashRedisRateLimitStore('https://example-redis.upstash.io/', 'tok_demo');
    const res = await store.consume({
      bucket: 'ai',
      hashedIp: 'abc123',
      limit: 10,
      windowMs: 60_000,
      countDailyCap: true,
      dailyCap: 250,
      nowMs: Date.UTC(2026, 11, 21, 12, 0, 0),
    });

    assert.equal(capturedUrl, 'https://example-redis.upstash.io/pipeline');
    assert.equal(capturedAuth, 'Bearer tok_demo');
    assert.ok(capturedBody.includes('rizzume:daily:2026-12-21'));
    assert.equal(res.allowed, false);
    assert.equal(res.reason, 'DAILY_CAP_REACHED');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('loadRateLimitConfig uses generous defaults for full review + 6-question interview sessions', async () => {
  const { loadRateLimitConfig } = await import('./rateLimiter');
  const cfg = loadRateLimitConfig({});
  assert.ok(cfg.ipWindowMax >= 40);
  assert.ok(cfg.lightIpWindowMax >= 100);
  assert.ok(cfg.dailyCap >= 1000);
});

test('createRateLimitMiddleware isolates different signed-in users sharing the same IP when keyBy is userOrIp', async () => {
  const { createRateLimitMiddleware } = await import('./rateLimiter');
  await withTempStorePath(async (filePath) => {
    const store = new FileRateLimitStore(filePath);
    const mw = createRateLimitMiddleware({
      store,
      bucket: 'ai',
      limit: 1,
      windowMs: 60_000,
      countDailyCap: true,
      dailyCap: 10,
      keyBy: 'userOrIp',
    });

    const invoke = async (uid: string) => {
      let nextCalled = false;
      let statusCode = 200;
      const req = {
        ip: '203.0.113.99',
        socket: { remoteAddress: '203.0.113.99' },
        user: { uid },
      } as unknown as Parameters<typeof mw>[0];
      const res = {
        setHeader() {
          return this;
        },
        status(code: number) {
          statusCode = code;
          return this;
        },
        json() {
          return this;
        },
      } as unknown as Parameters<typeof mw>[1];
      await mw(req, res, () => {
        nextCalled = true;
      });
      return { nextCalled, statusCode };
    };

    const user1First = await invoke('uid-alice');
    const user2First = await invoke('uid-bob');
    const user1Second = await invoke('uid-alice');

    assert.deepEqual(user1First, { nextCalled: true, statusCode: 200 });
    assert.deepEqual(user2First, { nextCalled: true, statusCode: 200 });
    assert.deepEqual(user1Second, { nextCalled: false, statusCode: 429 });
  });
});

