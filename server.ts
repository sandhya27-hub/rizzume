import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApiApp } from './server/app';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolvePort(raw: string | undefined): number {
  const parsed = Number.parseInt(raw ?? '', 10);
  if (Number.isFinite(parsed) && parsed > 0 && parsed <= 65535) {
    return parsed;
  }
  return 3000;
}

function resolvePublicBaseUrl(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

function escapeHtmlAttr(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

const PORT = resolvePort(process.env.PORT);
const distDir = path.resolve(__dirname, 'dist');
const distIndexPath = path.join(distDir, 'index.html');
const isProduction =
  process.env.NODE_ENV === 'production' ||
  (process.env.NODE_ENV !== 'development' && fs.existsSync(distIndexPath));

async function startServer() {
  const app = createApiApp({
    loadAccountModule: () => import('./server/accountModule'),
  });

  if (isProduction) {
    const rawHtml = fs.readFileSync(distIndexPath, 'utf8');
    const publicBaseUrl = resolvePublicBaseUrl(process.env.APP_URL);
    const renderIndexHtml = (requestPath: string): string => {
      if (!publicBaseUrl) return rawHtml;
      const safeOrigin = escapeHtmlAttr(publicBaseUrl);
      const safeOgImage = escapeHtmlAttr(`${publicBaseUrl}/og-image.jpg`);
      const safeCanonical = escapeHtmlAttr(`${publicBaseUrl}${requestPath}`);
      return rawHtml
        .replace('content="/og-image.jpg"', `content="${safeOgImage}"`)
        .replace('content="/og-image.jpg"', `content="${safeOgImage}"`)
        .replace(
          '</head>',
          `    <link rel="canonical" href="${safeCanonical}" />\n    <meta property="og:url" content="${safeCanonical}" />\n    <meta name="twitter:url" content="${safeOrigin}${escapeHtmlAttr(requestPath)}" />\n  </head>`,
        );
    };

    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '1y',
        immutable: true,
        fallthrough: false,
      }),
    );
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '1h',
      }),
    );
    app.get('*', (req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(renderIndexHtml(req.path));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Rizzume server listening on http://0.0.0.0:${PORT}`);
  });

  let shuttingDown = false;
  const shutdown = (signal: NodeJS.Signals) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}, shutting down cleanly...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
