import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';

export interface RateLimitConfig {
  /** Max requests allowed per IP inside one window for AI routes. */
  ipWindowMax: number;
  /** Window length in milliseconds (default 15 minutes). */
  windowMs: number;
  /** Max Gemini-backed requests across the whole deployment per UTC day. */
  dailyCap: number;
  /** Max requests allowed per IP inside one window for lightweight non-AI routes (parse/report). */
  lightIpWindowMax: number;
  /** Optional path for single-instance restart-safe persistence. */
  storePath: string;
}

export interface RateLimitResult {
  allowed: boolean;
  reason?: 'IP_RATE_LIMITED' | 'DAILY_CAP_REACHED';
  limit: number;
  remaining: number;
  dailyRemaining: number;
  retryAfterSec: number;
}

export interface RateLimitStore {
  consume(params: {
    bucket: string;
    hashedIp: string;
    limit: number;
    windowMs: number;
    countDailyCap: boolean;
    dailyCap: number;
    nowMs: number;
  }): Promise<RateLimitResult>;
}

interface PersistedData {
  windows: Record<string, { count: number; resetAt: number }>;
  daily: {
    dayKey: string;
    count: number;
  };
}

function getUtcDayKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

function secondsUntilNextUtcDay(nowMs: number): number {
  const now = new Date(nowMs);
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0);
  return Math.max(1, Math.ceil((next - nowMs) / 1000));
}

function parsePositiveInt(raw: string | undefined, fallback: number, min: number, max: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(parsed) || parsed < min) return fallback;
  return Math.min(parsed, max);
}

export function loadRateLimitConfig(env: NodeJS.ProcessEnv = process.env): RateLimitConfig {
  const windowMinutes = parsePositiveInt(env.RATE_LIMIT_WINDOW_MINUTES, 15, 1, 1440);
  const defaultStorePath = env.VERCEL
    ? '/tmp/rizzume-rate-limits.json'
    : path.resolve(process.cwd(), '.data', 'rate-limits.json');
  const storePath = env.RATE_LIMIT_STORE_PATH?.trim() || defaultStorePath;
  return {
    ipWindowMax: parsePositiveInt(env.RATE_LIMIT_MAX_PER_WINDOW, 40, 1, 1000),
    lightIpWindowMax: parsePositiveInt(env.RATE_LIMIT_LIGHT_MAX_PER_WINDOW, 100, 1, 2000),
    windowMs: windowMinutes * 60 * 1000,
    dailyCap: parsePositiveInt(env.DAILY_USAGE_CAP, 1000, 1, 100_000),
    storePath,
  };
}

/**
 * Hashes the client IP with the UTC day key so rate limits work without
 * ever storing raw IP addresses on disk or in Redis.
 */
export function hashClientIp(ip: string, dayKey: string, salt = process.env.INTERVIEW_TOKEN_SECRET?.trim() || 'rizzume-rl-v1'): string {
  const normalized = (ip || 'unknown').trim().toLowerCase();
  return crypto
    .createHash('sha256')
    .update(`${salt}:${dayKey}:${normalized}`)
    .digest('hex')
    .slice(0, 24);
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Atomic JSON file store so per-IP limits and the global daily usage cap
 * survive server restarts with zero database required.
 * Stores ONLY hashed IP keys and integer counters (never raw IPs or resume text).
 */
export class FileRateLimitStore implements RateLimitStore {
  private readonly filePath: string;
  private queue: Promise<void> = Promise.resolve();

  constructor(filePath: string) {
    this.filePath = path.resolve(filePath);
  }

  private async readState(nowMs: number): Promise<PersistedData> {
    const dayKey = getUtcDayKey(nowMs);
    try {
      const raw = await fs.readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      if (!isObjectRecord(parsed)) {
        return { windows: {}, daily: { dayKey, count: 0 } };
      }

      const windows: Record<string, { count: number; resetAt: number }> = {};
      if (isObjectRecord(parsed.windows)) {
        for (const [k, entry] of Object.entries(parsed.windows)) {
          if (
            isObjectRecord(entry) &&
            typeof entry.count === 'number' &&
            typeof entry.resetAt === 'number' &&
            entry.resetAt > nowMs
          ) {
            windows[k] = { count: Math.max(0, Math.floor(entry.count)), resetAt: entry.resetAt };
          }
        }
      }

      const dailyRaw = parsed.daily;
      const daily =
        isObjectRecord(dailyRaw) && dailyRaw.dayKey === dayKey && typeof dailyRaw.count === 'number'
          ? { dayKey, count: Math.max(0, Math.floor(dailyRaw.count)) }
          : { dayKey, count: 0 };

      return { windows, daily };
    } catch {
      return { windows: {}, daily: { dayKey, count: 0 } };
    }
  }

  private async writeState(state: PersistedData): Promise<void> {
    const dir = path.dirname(this.filePath);
    await fs.mkdir(dir, { recursive: true, mode: 0o700 });
    const tmpPath = `${this.filePath}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(state), { encoding: 'utf8', mode: 0o600 });
    await fs.rename(tmpPath, this.filePath);
  }

  async consume(params: {
    bucket: string;
    hashedIp: string;
    limit: number;
    windowMs: number;
    countDailyCap: boolean;
    dailyCap: number;
    nowMs: number;
  }): Promise<RateLimitResult> {
    let result!: RateLimitResult;

    const run = this.queue.then(async () => {
      const state = await this.readState(params.nowMs);
      const windowKey = `${params.bucket}:${params.hashedIp}`;
      const existing = state.windows[windowKey];
      const windowEntry =
        existing && existing.resetAt > params.nowMs
          ? existing
          : { count: 0, resetAt: params.nowMs + params.windowMs };

      const dailyRemainingBefore = Math.max(0, params.dailyCap - state.daily.count);
      const ipRemainingBefore = Math.max(0, params.limit - windowEntry.count);

      if (params.countDailyCap && state.daily.count >= params.dailyCap) {
        result = {
          allowed: false,
          reason: 'DAILY_CAP_REACHED',
          limit: params.limit,
          remaining: ipRemainingBefore,
          dailyRemaining: 0,
          retryAfterSec: secondsUntilNextUtcDay(params.nowMs),
        };
        return;
      }

      if (windowEntry.count >= params.limit) {
        result = {
          allowed: false,
          reason: 'IP_RATE_LIMITED',
          limit: params.limit,
          remaining: 0,
          dailyRemaining: dailyRemainingBefore,
          retryAfterSec: Math.max(1, Math.ceil((windowEntry.resetAt - params.nowMs) / 1000)),
        };
        return;
      }

      windowEntry.count += 1;
      state.windows[windowKey] = windowEntry;
      if (params.countDailyCap) {
        state.daily.count += 1;
      }

      await this.writeState(state);

      result = {
        allowed: true,
        limit: params.limit,
        remaining: Math.max(0, params.limit - windowEntry.count),
        dailyRemaining: Math.max(0, params.dailyCap - state.daily.count),
        retryAfterSec: 0,
      };
    });

    // Ensure future calls continue even if one filesystem write fails.
    this.queue = run.catch(() => {});
    await run;
    return result;
  }
}

/**
 * Optional shared HTTP REST store (Upstash Redis compatible) so per-IP limits
 * and daily usage caps hold identically across horizontally scaled instances.
 * Zero extra npm dependencies required.
 */
export class UpstashRedisRateLimitStore implements RateLimitStore {
  private readonly url: string;
  private readonly token: string;

  constructor(url: string, token: string) {
    this.url = url.replace(/\/+$/, '');
    this.token = token;
  }

  private async pipeline(commands: Array<Array<string | number>>): Promise<Array<{ result: unknown }>> {
    const response = await fetch(`${this.url}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(commands),
      signal: AbortSignal.timeout(3000),
    });

    if (!response.ok) {
      throw new Error(`RATE_LIMIT_STORE_HTTP_${response.status}`);
    }
    return (await response.json()) as Array<{ result: unknown }>;
  }

  async consume(params: {
    bucket: string;
    hashedIp: string;
    limit: number;
    windowMs: number;
    countDailyCap: boolean;
    dailyCap: number;
    nowMs: number;
  }): Promise<RateLimitResult> {
    const dayKey = getUtcDayKey(params.nowMs);
    const windowSec = Math.max(1, Math.ceil(params.windowMs / 1000));
    const windowSlot = Math.floor(params.nowMs / params.windowMs);
    const ipKey = `rizzume:rl:${params.bucket}:${windowSlot}:${params.hashedIp}`;
    const dailyKey = `rizzume:daily:${dayKey}`;

    const commands: Array<Array<string | number>> = [
      ['INCR', ipKey],
      ['EXPIRE', ipKey, windowSec + 5],
    ];
    if (params.countDailyCap) {
      commands.push(['INCR', dailyKey]);
      commands.push(['EXPIRE', dailyKey, secondsUntilNextUtcDay(params.nowMs) + 60]);
    } else {
      commands.push(['GET', dailyKey]);
    }

    const results = await this.pipeline(commands);
    const ipCount = Number(results[0]?.result ?? 1);
    const dailyCount = Number(results[2]?.result ?? 0);
    const dailyRemaining = Math.max(0, params.dailyCap - dailyCount);
    const ipRemaining = Math.max(0, params.limit - ipCount);

    if (params.countDailyCap && dailyCount > params.dailyCap) {
      return {
        allowed: false,
        reason: 'DAILY_CAP_REACHED',
        limit: params.limit,
        remaining: ipRemaining,
        dailyRemaining: 0,
        retryAfterSec: secondsUntilNextUtcDay(params.nowMs),
      };
    }

    if (ipCount > params.limit) {
      const nextWindowMs = (windowSlot + 1) * params.windowMs;
      return {
        allowed: false,
        reason: 'IP_RATE_LIMITED',
        limit: params.limit,
        remaining: 0,
        dailyRemaining,
        retryAfterSec: Math.max(1, Math.ceil((nextWindowMs - params.nowMs) / 1000)),
      };
    }

    return {
      allowed: true,
      limit: params.limit,
      remaining: ipRemaining,
      dailyRemaining,
      retryAfterSec: 0,
    };
  }
}

export function createRateLimitStore(config: RateLimitConfig): { store: RateLimitStore; mode: 'upstash-redis' | 'file' } {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (redisUrl && redisToken && redisUrl.startsWith('https://')) {
    return {
      store: new UpstashRedisRateLimitStore(redisUrl, redisToken),
      mode: 'upstash-redis',
    };
  }
  return {
    store: new FileRateLimitStore(config.storePath),
    mode: 'file',
  };
}

export function createRateLimitMiddleware(options: {
  store: RateLimitStore;
  bucket: string;
  limit: number;
  windowMs: number;
  countDailyCap: boolean;
  dailyCap: number;
  keyBy?: 'ip' | 'userOrIp';
}) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const nowMs = Date.now();
    const dayKey = getUtcDayKey(nowMs);
    const verifiedUid =
      options.keyBy === 'userOrIp'
        ? (req as Request & { user?: { uid?: string } }).user?.uid?.trim()
        : undefined;
    const rawKey = verifiedUid
      ? `uid:${verifiedUid}`
      : req.ip || req.socket.remoteAddress || 'unknown';
    const hashedIp = hashClientIp(rawKey, dayKey);

    try {
      const check = await options.store.consume({
        bucket: options.bucket,
        hashedIp,
        limit: options.limit,
        windowMs: options.windowMs,
        countDailyCap: options.countDailyCap,
        dailyCap: options.dailyCap,
        nowMs,
      });

      res.setHeader('X-RateLimit-Limit', String(check.limit));
      res.setHeader('X-RateLimit-Remaining', String(check.remaining));
      if (options.countDailyCap) {
        res.setHeader('X-DailyCap-Remaining', String(check.dailyRemaining));
      }

      if (!check.allowed) {
        res.setHeader('Retry-After', String(check.retryAfterSec));
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
        if (check.reason === 'DAILY_CAP_REACHED') {
          res.status(429).json({
            code: 'DAILY_CAP_REACHED',
            message:
              'Rizzume hit today\'s free review limit across all visitors. Come back after midnight UTC for fresh quota.',
            retryAfterSec: check.retryAfterSec,
          });
          return;
        }
        const waitMinutes = Math.max(1, Math.ceil(check.retryAfterSec / 60));
        res.status(429).json({
          code: 'RATE_LIMITED',
          message: verifiedUid
            ? `You hit the request limit for this account. Take a short breather and try again in about ${waitMinutes} min.`
            : `You hit the quick request limit from this connection. Take a breather and try again in about ${waitMinutes} min.`,
          retryAfterSec: check.retryAfterSec,
        });
        return;
      }

      next();
    } catch {
      // Fail open only on transient rate-limit store error so users aren't locked out by a disk glitch,
      // while logging zero user data or IPs.
      next();
    }
  };
}
