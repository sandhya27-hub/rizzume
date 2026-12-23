import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { NextFunction, Response } from 'express';
import {
  FirebaseTokenError,
  verifyFirebaseIdToken,
} from '../src/lib/verifyFirebaseToken.ts';
import { requireAuth, type AuthRequest } from '../src/middleware/auth.ts';

function createTestCertPair(kid: string) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rizzume-auth-test-'));
  const keyPath = path.join(tmpDir, `${kid}.key`);
  const certPath = path.join(tmpDir, `${kid}.crt`);
  try {
    execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-keyout',
        keyPath,
        '-out',
        certPath,
        '-days',
        '1',
        '-nodes',
        '-subj',
        `/CN=${kid}`,
      ],
      { stdio: 'ignore' },
    );
    return {
      kid,
      privateKeyPem: fs.readFileSync(keyPath, 'utf8'),
      certPem: fs.readFileSync(certPath, 'utf8'),
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function signJwt(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  privateKeyPem: string,
): string {
  const h = Buffer.from(JSON.stringify(header)).toString('base64url');
  const p = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${h}.${p}`);
  signer.end();
  const sig = signer.sign(privateKeyPem).toString('base64url');
  return `${h}.${p}.${sig}`;
}

function makeMockFetch(certs: Record<string, string>, maxAge = 3600) {
  let calls = 0;
  const fetchImpl = (async () => {
    calls += 1;
    return new Response(JSON.stringify(certs), {
      status: 200,
      headers: {
        'content-type': 'application/json',
        'cache-control': `public, max-age=${maxAge}`,
      },
    });
  }) as typeof fetch;
  return { fetchImpl, getCalls: () => calls };
}

const PROJECT_ID = 'rizzume-test-project';
const NOW_SEC = 1_800_000_000;
const NOW_MS = NOW_SEC * 1000;

const pairA = createTestCertPair('kid-a');
const pairB = createTestCertPair('kid-b');

function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    aud: PROJECT_ID,
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    sub: 'user-uid-123',
    email: 'tester@example.com',
    email_verified: true,
    name: 'Test User',
    iat: NOW_SEC - 30,
    auth_time: NOW_SEC - 60,
    exp: NOW_SEC + 3600,
    ...overrides,
  };
}

test('verifyFirebaseIdToken accepts a valid RS256 Firebase token and returns user claims', async () => {
  const token = signJwt({ alg: 'RS256', kid: pairA.kid }, validPayload(), pairA.privateKeyPem);
  const mock = makeMockFetch({ [pairA.kid]: pairA.certPem });

  const user = await verifyFirebaseIdToken(token, {
    projectId: PROJECT_ID,
    fetchImpl: mock.fetchImpl,
    nowMs: () => NOW_MS,
  });

  assert.equal(user.uid, 'user-uid-123');
  assert.equal(user.email, 'tester@example.com');
  assert.equal(user.name, 'Test User');
  assert.equal(mock.getCalls(), 1);
});

test('verifyFirebaseIdToken rejects expired, wrong-aud, wrong-iss, missing-sub, future-iat, alg:none, and tampered tokens', async () => {
  const mock = makeMockFetch({ [pairA.kid]: pairA.certPem });
  const opts = {
    projectId: PROJECT_ID,
    fetchImpl: mock.fetchImpl,
    nowMs: () => NOW_MS,
  };

  const cases: Array<{ name: string; token: string }> = [
    {
      name: 'expired',
      token: signJwt({ alg: 'RS256', kid: pairA.kid }, validPayload({ exp: NOW_SEC - 1 }), pairA.privateKeyPem),
    },
    {
      name: 'wrong audience',
      token: signJwt({ alg: 'RS256', kid: pairA.kid }, validPayload({ aud: 'other-project' }), pairA.privateKeyPem),
    },
    {
      name: 'wrong issuer',
      token: signJwt(
        { alg: 'RS256', kid: pairA.kid },
        validPayload({ iss: 'https://securetoken.google.com/other-project' }),
        pairA.privateKeyPem,
      ),
    },
    {
      name: 'empty sub',
      token: signJwt({ alg: 'RS256', kid: pairA.kid }, validPayload({ sub: '' }), pairA.privateKeyPem),
    },
    {
      name: 'future iat',
      token: signJwt({ alg: 'RS256', kid: pairA.kid }, validPayload({ iat: NOW_SEC + 300 }), pairA.privateKeyPem),
    },
    {
      name: 'alg none',
      token: `${Buffer.from(JSON.stringify({ alg: 'none', kid: pairA.kid })).toString('base64url')}.${Buffer.from(JSON.stringify(validPayload())).toString('base64url')}.sig`,
    },
    {
      name: 'wrong signing key',
      token: signJwt({ alg: 'RS256', kid: pairA.kid }, validPayload(), pairB.privateKeyPem),
    },
    {
      name: 'tampered payload',
      token: (() => {
        const good = signJwt({ alg: 'RS256', kid: pairA.kid }, validPayload(), pairA.privateKeyPem);
        const [h, , s] = good.split('.');
        const forged = Buffer.from(JSON.stringify(validPayload({ sub: 'admin-uid' }))).toString('base64url');
        return `${h}.${forged}.${s}`;
      })(),
    },
  ];

  for (const c of cases) {
    await assert.rejects(
      () => verifyFirebaseIdToken(c.token, opts),
      (err: unknown) => err instanceof FirebaseTokenError && err.code === 'INVALID_TOKEN' && err.status === 401,
      `expected INVALID_TOKEN for ${c.name}`,
    );
  }
});

test('verifyFirebaseIdToken refreshes certs after cooldown when kid rotates', async () => {
  const tokenB = signJwt({ alg: 'RS256', kid: pairB.kid }, validPayload(), pairB.privateKeyPem);
  let call = 0;
  const fetchImpl = (async () => {
    call += 1;
    return new Response(JSON.stringify({ [pairB.kid]: pairB.certPem }), {
      status: 200,
      headers: { 'content-type': 'application/json', 'cache-control': 'max-age=3600' },
    });
  }) as typeof fetch;

  const user = await verifyFirebaseIdToken(tokenB, {
    projectId: PROJECT_ID,
    fetchImpl,
    nowMs: () => NOW_MS + 120_000,
    cache: {
      certs: { [pairA.kid]: pairA.certPem },
      lastFetchedMs: NOW_MS,
      expiresAtMs: NOW_MS + 3_600_000,
    },
  });

  assert.equal(user.uid, 'user-uid-123');
  assert.equal(call, 1);
});

test('verifyFirebaseIdToken fails closed with AUTH_UNAVAILABLE when certs cannot be fetched', async () => {
  const token = signJwt({ alg: 'RS256', kid: pairA.kid }, validPayload(), pairA.privateKeyPem);
  const fetchImpl = (async () => {
    throw new Error('network down');
  }) as typeof fetch;

  await assert.rejects(
    () =>
      verifyFirebaseIdToken(token, {
        projectId: PROJECT_ID,
        fetchImpl,
        nowMs: () => NOW_MS,
      }),
    (err: unknown) => err instanceof FirebaseTokenError && err.code === 'AUTH_UNAVAILABLE' && err.status === 503,
  );
});

test('requireAuth middleware returns 401 UNAUTHORIZED when Authorization header is missing', async () => {
  let statusCode = 200;
  let body: unknown = null;
  let nextCalled = false;
  const headers = new Map<string, string>();

  const req = { headers: {} } as AuthRequest;
  const res = {
    setHeader(key: string, val: string) {
      headers.set(key.toLowerCase(), val);
      return this;
    },
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(payload: unknown) {
      body = payload;
      return this;
    },
  } as unknown as Response;

  await requireAuth(req, res, (() => {
    nextCalled = true;
  }) as NextFunction);

  assert.equal(nextCalled, false);
  assert.equal(statusCode, 401);
  assert.deepEqual(body, {
    code: 'UNAUTHORIZED',
    message: 'Please sign in to access your account.',
  });
  assert.ok(headers.get('cache-control')?.includes('no-store'));
});
