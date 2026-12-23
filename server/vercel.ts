import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApiApp } from './app';

let cachedApp: ReturnType<typeof createApiApp> | null = null;

function getApp() {
  if (!cachedApp) {
    cachedApp = createApiApp({
      // Built separately into api/_account.js so firebase-admin, pg, and drizzle-orm
      // are never imported during serverless cold start for non-account routes.
      // @ts-expect-error generated at build time by esbuild
      loadAccountModule: () => import('./_account.js'),
    });
  }
  return cachedApp;
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    const app = getApp();
    return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
  } catch (err) {
    cachedApp = null;
    const errorName = err instanceof Error ? err.name : 'UnknownError';
    const message =
      err instanceof Error ? err.message.slice(0, 300) : 'Unexpected server initialization error.';
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(
        JSON.stringify({
          code: 'SERVER_INIT_ERROR',
          errorName,
          message,
        }),
      );
    }
  }
}
