import crypto from 'node:crypto';
import firebaseConfig from '../../firebase-applet-config.json';

export const FIREBASE_CERT_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const DEFAULT_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour fallback
const MIN_CACHE_TTL_MS = 60 * 1000; // 1 minute floor
const MAX_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hour cap
const FORCE_REFRESH_COOLDOWN_MS = 60 * 1000; // Prevent DoS hammering Google on unknown kid
const CLOCK_SKEW_SECONDS = 60;
const CERT_FETCH_TIMEOUT_MS = 5000;

export interface VerifiedFirebaseUser {
  uid: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
  aud: string;
  iss: string;
  sub: string;
  iat: number;
  exp: number;
  auth_time?: number;
  [key: string]: unknown;
}

export class FirebaseTokenError extends Error {
  readonly code: 'INVALID_TOKEN' | 'AUTH_UNAVAILABLE';
  readonly status: 401 | 503;

  constructor(code: 'INVALID_TOKEN' | 'AUTH_UNAVAILABLE', message: string, cause?: unknown) {
    super(message, cause !== undefined ? { cause } : undefined);
    this.name = 'FirebaseTokenError';
    this.code = code;
    this.status = code === 'AUTH_UNAVAILABLE' ? 503 : 401;
  }
}

interface CertCache {
  certs: Record<string, string>;
  expiresAtMs: number;
  lastFetchedMs: number;
}

export interface VerifyOptions {
  projectId?: string;
  fetchImpl?: typeof fetch;
  nowMs?: () => number;
  certUrl?: string;
  cache?: CertCache | null;
}

let sharedCache: CertCache | null = null;
let inflightFetch: Promise<CertCache> | null = null;

export function resetFirebaseCertCache() {
  sharedCache = null;
  inflightFetch = null;
}

function getDefaultProjectId(): string {
  const fromEnv = process.env['FIREBASE_PROJECT_ID']?.trim();
  return fromEnv || firebaseConfig.projectId;
}

function parseMaxAgeMs(cacheControlHeader: string | null): number {
  if (!cacheControlHeader) return DEFAULT_CACHE_TTL_MS;
  const match = /max-age=(\d+)/i.exec(cacheControlHeader);
  if (!match) return DEFAULT_CACHE_TTL_MS;
  const seconds = Number.parseInt(match[1], 10);
  if (!Number.isFinite(seconds) || seconds <= 0) return DEFAULT_CACHE_TTL_MS;
  return Math.max(MIN_CACHE_TTL_MS, Math.min(MAX_CACHE_TTL_MS, seconds * 1000));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function decodeBase64UrlJson(segment: string): Record<string, unknown> {
  if (!segment || !/^[A-Za-z0-9_-]+$/.test(segment)) {
    throw new FirebaseTokenError('INVALID_TOKEN', 'Malformed sign-in token.');
  }
  let raw: string;
  try {
    raw = Buffer.from(segment, 'base64url').toString('utf8');
  } catch (err) {
    throw new FirebaseTokenError('INVALID_TOKEN', 'Malformed sign-in token.', err);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new FirebaseTokenError('INVALID_TOKEN', 'Malformed sign-in token.', err);
  }
  if (!isPlainObject(parsed)) {
    throw new FirebaseTokenError('INVALID_TOKEN', 'Malformed sign-in token.');
  }
  return parsed;
}

async function fetchPublicCerts(
  certUrl: string,
  fetchImpl: typeof fetch,
  nowMs: () => number,
): Promise<CertCache> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), CERT_FETCH_TIMEOUT_MS);

  try {
    const response = await fetchImpl(certUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Certificate endpoint returned HTTP ${response.status}`);
    }
    const body: unknown = await response.json();
    if (!isPlainObject(body)) {
      throw new Error('Certificate endpoint returned unexpected payload');
    }
    const certs: Record<string, string> = {};
    for (const [kid, pem] of Object.entries(body)) {
      if (kid && typeof pem === 'string' && pem.includes('BEGIN CERTIFICATE')) {
        certs[kid] = pem;
      }
    }
    if (Object.keys(certs).length === 0) {
      throw new Error('Certificate endpoint returned zero valid certificates');
    }
    const fetchedAt = nowMs();
    const ttlMs = parseMaxAgeMs(response.headers.get('cache-control'));
    return {
      certs,
      lastFetchedMs: fetchedAt,
      expiresAtMs: fetchedAt + ttlMs,
    };
  } catch (err) {
    throw new FirebaseTokenError(
      'AUTH_UNAVAILABLE',
      'Sign-in verification is temporarily unavailable. Please try again in a moment.',
      err,
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

async function getCertsForKid(
  kid: string,
  options: {
    certUrl: string;
    fetchImpl: typeof fetch;
    nowMs: () => number;
    useSharedCache: boolean;
    localCache: CertCache | null;
  },
): Promise<{ certs: Record<string, string>; cache: CertCache }> {
  const currentNow = options.nowMs();
  const existing = options.useSharedCache ? sharedCache : options.localCache;

  const isFresh = existing !== null && currentNow < existing.expiresAtMs;
  const hasKid = existing !== null && typeof existing.certs[kid] === 'string';
  const withinCooldown = existing !== null && currentNow - existing.lastFetchedMs < FORCE_REFRESH_COOLDOWN_MS;

  // Serve cached certs if fresh AND either we already have the key or we just fetched recently.
  if (existing && isFresh && (hasKid || withinCooldown)) {
    return { certs: existing.certs, cache: existing };
  }

  // Deduplicate concurrent refreshes when using the shared global cache.
  if (options.useSharedCache) {
    if (!inflightFetch) {
      inflightFetch = fetchPublicCerts(options.certUrl, options.fetchImpl, options.nowMs)
        .then((next) => {
          sharedCache = next;
          return next;
        })
        .finally(() => {
          inflightFetch = null;
        });
    }
    try {
      const next = await inflightFetch;
      return { certs: next.certs, cache: next };
    } catch (err) {
      // If a refresh failed because of a transient network issue, fall back to an existing
      // cached cert ONLY if it has not expired. Never accept expired/missing certs.
      if (existing && currentNow < existing.expiresAtMs) {
        return { certs: existing.certs, cache: existing };
      }
      throw err;
    }
  }

  try {
    const next = await fetchPublicCerts(options.certUrl, options.fetchImpl, options.nowMs);
    return { certs: next.certs, cache: next };
  } catch (err) {
    if (existing && currentNow < existing.expiresAtMs) {
      return { certs: existing.certs, cache: existing };
    }
    throw err;
  }
}

/**
 * Cryptographically verifies a Firebase Auth ID token (RS256 JWT) using Google's
 * official public X.509 certificates and Node's built-in `node:crypto` module.
 * Zero dependency on `firebase-admin`, making it fast and reliable on Vercel Node.js
 * serverless functions as well as Cloud Run and local dev.
 */
export async function verifyFirebaseIdToken(
  token: string,
  options: VerifyOptions = {},
): Promise<VerifiedFirebaseUser> {
  if (typeof token !== 'string' || !token.trim()) {
    throw new FirebaseTokenError('INVALID_TOKEN', 'Your sign-in session expired. Please sign in again.');
  }

  const trimmed = token.trim();
  const parts = trimmed.split('.');
  if (parts.length !== 3) {
    throw new FirebaseTokenError('INVALID_TOKEN', 'Malformed sign-in token.');
  }

  const [headerSeg, payloadSeg, sigSeg] = parts;
  if (!headerSeg || !payloadSeg || !sigSeg || !/^[A-Za-z0-9_-]+$/.test(sigSeg)) {
    throw new FirebaseTokenError('INVALID_TOKEN', 'Malformed sign-in token.');
  }

  const header = decodeBase64UrlJson(headerSeg);
  if (header['alg'] !== 'RS256') {
    throw new FirebaseTokenError('INVALID_TOKEN', 'Unsupported sign-in token algorithm.');
  }
  const kid = header['kid'];
  if (typeof kid !== 'string' || kid.length === 0 || kid.length > 200) {
    throw new FirebaseTokenError('INVALID_TOKEN', 'Missing sign-in token key identifier.');
  }

  const projectId = (options.projectId ?? getDefaultProjectId()).trim();
  if (!projectId) {
    throw new FirebaseTokenError(
      'AUTH_UNAVAILABLE',
      'Sign-in verification is temporarily unavailable. Please try again in a moment.',
    );
  }

  const useSharedCache = options.cache === undefined && options.fetchImpl === undefined && options.certUrl === undefined;
  const { certs } = await getCertsForKid(kid, {
    certUrl: options.certUrl ?? FIREBASE_CERT_URL,
    fetchImpl: options.fetchImpl ?? fetch,
    nowMs: options.nowMs ?? Date.now,
    useSharedCache,
    localCache: options.cache ?? null,
  });

  const certPem = certs[kid];
  if (!certPem) {
    throw new FirebaseTokenError('INVALID_TOKEN', 'Sign-in token key could not be verified.');
  }

  const signature = Buffer.from(sigSeg, 'base64url');
  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerSeg}.${payloadSeg}`);
  verifier.end();

  let signatureValid = false;
  try {
    signatureValid = verifier.verify(certPem, signature);
  } catch {
    signatureValid = false;
  }
  if (!signatureValid) {
    throw new FirebaseTokenError('INVALID_TOKEN', 'Invalid sign-in token signature.');
  }

  const payload = decodeBase64UrlJson(payloadSeg);
  const nowSec = Math.floor((options.nowMs ?? Date.now)() / 1000);

  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  if (payload['aud'] !== projectId || payload['iss'] !== expectedIssuer) {
    throw new FirebaseTokenError('INVALID_TOKEN', 'Sign-in token is not valid for this app.');
  }

  const sub = payload['sub'];
  if (typeof sub !== 'string' || sub.length === 0 || sub.length > 128) {
    throw new FirebaseTokenError('INVALID_TOKEN', 'Sign-in token is missing a valid user ID.');
  }

  const exp = payload['exp'];
  if (typeof exp !== 'number' || !Number.isFinite(exp) || exp <= nowSec) {
    throw new FirebaseTokenError('INVALID_TOKEN', 'Your sign-in session expired. Please sign in again.');
  }

  const iat = payload['iat'];
  if (typeof iat !== 'number' || !Number.isFinite(iat) || iat > nowSec + CLOCK_SKEW_SECONDS) {
    throw new FirebaseTokenError('INVALID_TOKEN', 'Invalid sign-in token issue time.');
  }

  const authTime = payload['auth_time'];
  if (
    authTime !== undefined &&
    (typeof authTime !== 'number' || !Number.isFinite(authTime) || authTime > nowSec + CLOCK_SKEW_SECONDS)
  ) {
    throw new FirebaseTokenError('INVALID_TOKEN', 'Invalid sign-in token auth time.');
  }

  return {
    ...payload,
    uid: sub,
    sub,
    aud: projectId,
    iss: expectedIssuer,
    iat,
    exp,
    email: typeof payload['email'] === 'string' ? payload['email'] : undefined,
    email_verified: typeof payload['email_verified'] === 'boolean' ? payload['email_verified'] : undefined,
    name: typeof payload['name'] === 'string' ? payload['name'] : undefined,
    picture: typeof payload['picture'] === 'string' ? payload['picture'] : undefined,
    auth_time: typeof authTime === 'number' ? authTime : undefined,
  };
}
