import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import {
  MAX_FILE_BYTES,
  MAX_TEXT_CHARS,
} from './server/resumeSanitizer';
import {
  ResumeParseError,
  parsePastedResumeText,
  parseResumeBuffer,
} from './server/resumeParser';
import { analyzeRequestSchema } from './server/analyzeSchema';
import { AnalyzeServiceError, analyzeResumeText } from './server/analyzeService';
import {
  interviewAnswerRequestSchema,
  interviewReportRequestSchema,
  interviewStartRequestSchema,
} from './server/interviewSchema';
import { decryptAnswerToken } from './server/interviewToken';
import {
  InterviewServiceError,
  buildVerifiedInterview,
  gradeTypedAnswer,
  markMcqAnswer,
} from './server/interviewService';
import {
  createRateLimitMiddleware,
  createRateLimitStore,
  loadRateLimitConfig,
} from './server/rateLimiter';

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

// Strict in-memory storage: uploaded files NEVER touch disk or any database.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_BYTES,
    files: 1,
    fields: 2,
  },
});

const pasteSchema = z.object({
  text: z.string().max(MAX_TEXT_CHARS, 'Pasted text is too long.'),
});

function setNoStore(res: Response) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
}

function handleSingleFileUpload(req: Request, res: Response, next: NextFunction) {
  upload.single('file')(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }

    setNoStore(res);
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({
        code: 'FILE_TOO_LARGE',
        message: 'That file is over 4 MB. Shrink it or paste your resume text instead.',
      });
      return;
    }

    res.status(400).json({
      code: 'UPLOAD_ERROR',
      message: 'Could not receive that file. Try uploading again or paste your resume text.',
    });
  });
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // Trust the first reverse proxy hop (Cloud Run) so req.ip reflects the caller.
  app.set('trust proxy', 1);

  // Baseline security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Health check endpoint for Cloud Run startup/liveness probes (no secrets, no rate limit).
  app.get('/api/health', (_req: Request, res: Response) => {
    setNoStore(res);
    res.json({ status: 'ok' });
  });

  // Durable per-IP rate limiting & global daily usage cap (survives restarts; Redis optional for scaling)
  const rlConfig = loadRateLimitConfig();
  const { store: rlStore } = createRateLimitStore(rlConfig);
  const aiRateLimit = createRateLimitMiddleware({
    store: rlStore,
    bucket: 'ai',
    limit: rlConfig.ipWindowMax,
    windowMs: rlConfig.windowMs,
    countDailyCap: true,
    dailyCap: rlConfig.dailyCap,
  });
  const lightRateLimit = createRateLimitMiddleware({
    store: rlStore,
    bucket: 'light',
    limit: rlConfig.lightIpWindowMax,
    windowMs: rlConfig.windowMs,
    countDailyCap: false,
    dailyCap: rlConfig.dailyCap,
  });

  // Strict JSON size cap for pasted resumes (never log request bodies).
  app.use('/api/resume/parse', lightRateLimit, (req, res, next) => {
    setNoStore(res);
    const contentType = req.headers['content-type'] ?? '';
    if (contentType.includes('multipart/form-data')) {
      handleSingleFileUpload(req, res, next);
      return;
    }
    express.json({ limit: '256kb' })(req, res, next);
  });

  app.post('/api/resume/parse', async (req: Request, res: Response) => {
    setNoStore(res);
    try {
      const contentType = req.headers['content-type'] ?? '';

      if (contentType.includes('multipart/form-data')) {
        const file = req.file;
        if (!file) {
          res.status(400).json({
            code: 'EMPTY_FILE',
            message: 'Pick a PDF or DOCX file first, or switch to Paste text.',
          });
          return;
        }

        const parsed = await parseResumeBuffer(file.buffer);
        // Drop buffer reference immediately after parsing finishes.
        file.buffer = Buffer.alloc(0);
        res.json(parsed);
        return;
      }

      const validated = pasteSchema.safeParse(req.body);
      if (!validated.success) {
        res.status(400).json({
          code: 'TEXT_TOO_SHORT',
          message: 'Paste your resume text (at least 30 characters) to continue.',
        });
        return;
      }

      const parsed = parsePastedResumeText(validated.data.text);
      res.json(parsed);
    } catch (error) {
      if (error instanceof ResumeParseError) {
        res.status(error.status).json({
          code: error.code,
          message: error.message,
        });
        return;
      }

      // Generic error message; never leak stack traces or document contents.
      res.status(500).json({
        code: 'PARSE_FAILED',
        message: 'Something went wrong reading that resume. Try pasting the text instead.',
      });
    }
  });

  app.post(
    '/api/analyze',
    aiRateLimit,
    express.json({ limit: '256kb' }),
    async (req: Request, res: Response) => {
      setNoStore(res);
      const parsedBody = analyzeRequestSchema.safeParse(req.body);
      if (!parsedBody.success) {
        const firstIssue = parsedBody.error.issues[0];
        res.status(400).json({
          code: 'INVALID_INPUT',
          message: firstIssue?.message ?? 'Check your resume text and target role.',
        });
        return;
      }

      try {
        const result = await analyzeResumeText(parsedBody.data);
        res.json(result);
      } catch (error) {
        if (error instanceof AnalyzeServiceError) {
          res.status(error.status).json({
            code: error.code,
            message: error.message,
          });
          return;
        }
        res.status(500).json({
          code: 'ANALYZE_FAILED',
          message: 'Could not complete the resume review right now. Please try again.',
        });
      }
    },
  );

  app.post(
    '/api/interview/start',
    aiRateLimit,
    express.json({ limit: '256kb' }),
    async (req: Request, res: Response) => {
      setNoStore(res);
      const parsedBody = interviewStartRequestSchema.safeParse(req.body);
      if (!parsedBody.success) {
        const firstIssue = parsedBody.error.issues[0];
        res.status(400).json({
          code: 'INVALID_INPUT',
          message: firstIssue?.message ?? 'Check your resume text and target role.',
        });
        return;
      }

      try {
        const result = await buildVerifiedInterview(parsedBody.data);
        res.json(result);
      } catch (error) {
        if (error instanceof InterviewServiceError) {
          res.status(error.status).json({
            code: error.code,
            message: error.message,
          });
          return;
        }
        res.status(500).json({
          code: 'INTERVIEW_START_FAILED',
          message: 'Could not prepare your interview questions right now. Please try again.',
        });
      }
    },
  );

  app.post(
    '/api/interview/answer',
    aiRateLimit,
    express.json({ limit: '256kb' }),
    async (req: Request, res: Response) => {
      setNoStore(res);
      const parsedBody = interviewAnswerRequestSchema.safeParse(req.body);
      if (!parsedBody.success) {
        const firstIssue = parsedBody.error.issues[0];
        res.status(400).json({
          code: 'INVALID_INPUT',
          message: firstIssue?.message ?? 'Check your answer and try again.',
        });
        return;
      }

      const payload = decryptAnswerToken(parsedBody.data.answerToken);
      if (!payload) {
        res.status(400).json({
          code: 'INVALID_TOKEN',
          message: 'This interview session expired or could not be verified. Start a fresh set.',
        });
        return;
      }

      const entry = payload.answers[parsedBody.data.questionId];
      if (!entry) {
        res.status(404).json({
          code: 'QUESTION_NOT_FOUND',
          message: 'That question was not found in this interview session.',
        });
        return;
      }

      try {
        if (entry.type === 'mcq') {
          if (typeof parsedBody.data.selectedIndex !== 'number') {
            res.status(400).json({
              code: 'MISSING_SELECTION',
              message: 'Pick one option (A, B, C, or D) before submitting.',
            });
            return;
          }
          res.json(markMcqAnswer(entry, parsedBody.data.selectedIndex));
          return;
        }

        const typedAnswer = (parsedBody.data.typedAnswer ?? '').trim();
        if (typedAnswer.length < 5) {
          res.status(400).json({
            code: 'ANSWER_TOO_SHORT',
            message: 'Write at least a short sentence before submitting your answer.',
          });
          return;
        }

        const graded = await gradeTypedAnswer(entry, typedAnswer);
        res.json(graded);
      } catch (error) {
        if (error instanceof InterviewServiceError) {
          res.status(error.status).json({
            code: error.code,
            message: error.message,
          });
          return;
        }
        res.status(500).json({
          code: 'INTERVIEW_ANSWER_FAILED',
          message: 'Could not check that answer right now. Please try again.',
        });
      }
    },
  );

  app.post(
    '/api/interview/report',
    lightRateLimit,
    express.json({ limit: '16kb' }),
    (req: Request, res: Response) => {
      setNoStore(res);
      const parsedBody = interviewReportRequestSchema.safeParse(req.body);
      if (!parsedBody.success) {
        res.status(400).json({
          code: 'INVALID_REPORT',
          message: 'Pick a reason before sending the report.',
        });
        return;
      }

      // Log strictly non-PII aggregate metadata only — never resume text, prompts, or answers.
      console.info(
        JSON.stringify({
          event: 'question_reported',
          questionType: parsedBody.data.questionType,
          difficulty: parsedBody.data.difficulty,
          reason: parsedBody.data.reason,
        }),
      );

      res.json({ recorded: true });
    },
  );

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.parse.failed') {
      setNoStore(res);
      res.status(400).json({
        code: 'INVALID_REQUEST',
        message: 'Could not read that request. Try again or paste your resume text.',
      });
      return;
    }
    next(err);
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

createApp().catch((err) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
