import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import {
  MAX_FILE_BYTES,
  MAX_TEXT_CHARS,
} from './resumeSanitizer';
import {
  ResumeParseError,
  parsePastedResumeText,
  parseResumeBuffer,
} from './resumeParser';
import { analyzeRequestSchema } from './analyzeSchema';
import { AnalyzeServiceError, analyzeResumeText } from './analyzeService';
import {
  interviewAnswerRequestSchema,
  interviewReportRequestSchema,
  interviewStartRequestSchema,
} from './interviewSchema';
import { decryptAnswerToken } from './interviewToken';
import {
  InterviewServiceError,
  buildVerifiedInterview,
  gradeTypedAnswer,
  markMcqAnswer,
} from './interviewService';
import {
  createRateLimitMiddleware,
  createRateLimitStore,
  loadRateLimitConfig,
} from './rateLimiter';
import { requireAuth, type AuthRequest } from '../src/middleware/auth.ts';
import type * as AccountModule from './accountModule';

export type AccountModuleLoader = () => Promise<typeof AccountModule>;

export interface ApiAppOptions {
  loadAccountModule?: AccountModuleLoader;
}

const EXPERIENCE_LEVELS = ['', 'student', 'junior', 'mid', 'senior'] as const;

const accountProfileUpdateSchema = z.object({
  displayName: z.string().trim().max(80).optional(),
  targetRole: z.string().trim().max(80).optional(),
  experienceLevel: z.enum(EXPERIENCE_LEVELS).optional(),
  voiceMode: z.enum(['genz', 'plain']).optional(),
  xp: z.number().int().min(0).max(1_000_000).optional(),
  streakCount: z.number().int().min(0).max(10_000).optional(),
});

const scoreSnapshotSchema = z.object({
  targetRole: z.string().trim().min(1).max(80),
  score: z.number().finite().min(0).max(100),
  bandId: z.string().trim().min(1).max(40),
});

// Strict in-memory storage: uploaded files NEVER touch disk or any database.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_BYTES,
    files: 1,
    fields: 10,
  },
});

const pasteSchema = z.object({
  text: z.string().max(MAX_TEXT_CHARS, 'Pasted text is too long.'),
});

function setNoStore(res: Response) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
}

function isDatabaseConfigured(): boolean {
  return Boolean(
    process.env['SQL_HOST']?.trim() &&
      process.env['SQL_USER']?.trim() &&
      process.env['SQL_DB_NAME']?.trim(),
  );
}

function requireDatabaseConfigured(_req: Request, res: Response, next: NextFunction) {
  if (!isDatabaseConfigured()) {
    setNoStore(res);
    res.status(503).json({
      code: 'ACCOUNT_DB_NOT_CONFIGURED',
      message:
        'Saved profile history needs database credentials (SQL_HOST, SQL_USER, SQL_PASSWORD, SQL_DB_NAME) configured on this host. Resume reviews and interview practice still work while signed in.',
    });
    return;
  }
  next();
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

    const code = err instanceof multer.MulterError ? err.code : 'UNKNOWN_UPLOAD_ERROR';
    console.warn(JSON.stringify({ event: 'upload_receive_failed', code }));
    res.status(400).json({
      code: 'UPLOAD_ERROR',
      message: 'Could not receive that file. Try uploading again or paste your resume text.',
    });
  });
}

/**
 * Shared Express application mounting all security headers, rate limiters,
 * and /api/* endpoints. Reused by both Cloud Run / local server.ts and
 * the Vercel serverless entrypoint (server/vercel.ts -> api/index.js).
 */
export function createApiApp(options: ApiAppOptions = {}): express.Express {
  const { loadAccountModule } = options;
  const app = express();
  app.disable('x-powered-by');
  // Trust the first reverse proxy hop (Cloud Run / Vercel) so req.ip reflects the caller.
  app.set('trust proxy', 1);

  // Baseline security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    // Required so Firebase signInWithPopup can receive postMessage results reliably.
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });

  // Health check endpoint for startup/liveness probes (no secrets, no rate limit).
  app.get('/api/health', (_req: Request, res: Response) => {
    setNoStore(res);
    res.json({
      status: 'ok',
      nodeVersion: process.version,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      databaseConfigured: isDatabaseConfigured(),
    });
  });

  // Durable per-IP rate limiting & global daily usage cap (Redis optional for scaling).
  const rlConfig = loadRateLimitConfig();
  const { store: rlStore } = createRateLimitStore(rlConfig);
  const aiRateLimit = createRateLimitMiddleware({
    store: rlStore,
    bucket: 'ai',
    limit: rlConfig.ipWindowMax,
    windowMs: rlConfig.windowMs,
    countDailyCap: true,
    dailyCap: rlConfig.dailyCap,
    keyBy: 'userOrIp',
  });
  const answerRateLimit = createRateLimitMiddleware({
    store: rlStore,
    bucket: 'interview-answer',
    limit: rlConfig.ipWindowMax,
    windowMs: rlConfig.windowMs,
    countDailyCap: true,
    dailyCap: rlConfig.dailyCap,
    keyBy: 'userOrIp',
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
  app.use('/api/resume/parse', lightRateLimit, requireAuth, (req, res, next) => {
    setNoStore(res);
    const contentType = String(req.headers['content-type'] ?? '').toLowerCase();
    if (contentType.includes('multipart/form-data')) {
      handleSingleFileUpload(req, res, next);
      return;
    }
    express.json({ limit: '256kb' })(req, res, next);
  });

  app.post('/api/resume/parse', async (req: Request, res: Response) => {
    setNoStore(res);
    try {
      const contentType = String(req.headers['content-type'] ?? '').toLowerCase();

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

      // Log non-PII error type only; never leak stack traces or document contents.
      const errName = error instanceof Error ? error.name : 'UnknownError';
      console.warn(JSON.stringify({ event: 'resume_parse_unexpected', errorName: errName }));
      res.status(500).json({
        code: 'PARSE_FAILED',
        message: 'Something went wrong reading that resume. Try pasting the text instead.',
      });
    }
  });

  app.post(
    '/api/analyze',
    lightRateLimit,
    requireAuth,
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
    lightRateLimit,
    requireAuth,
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
    lightRateLimit,
    requireAuth,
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

        // Only apply Gemini answer rate limits to typed answers that actually invoke Gemini;
        // instant MCQ checks stay zero-cost and never consume AI quota.
        const allowed = await new Promise<boolean>((resolve) => {
          let settled = false;
          const finish = (value: boolean) => {
            if (settled) return;
            settled = true;
            res.off('finish', onStop);
            res.off('close', onStop);
            resolve(value);
          };
          const onStop = () => finish(false);
          res.once('finish', onStop);
          res.once('close', onStop);
          void answerRateLimit(req, res, () => finish(true));
        });
        if (!allowed) return;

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
    requireAuth,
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

  // Authenticated account routes backed by Cloud SQL PostgreSQL (non-PII profile & score summary only).
  app.get(
    '/api/account/me',
    lightRateLimit,
    requireDatabaseConfigured,
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      setNoStore(res);
      try {
        if (!loadAccountModule) throw new Error('Account database module is unavailable.');
        const { getOrCreateUser, getScoreHistoryForUid } = await loadAccountModule();
        const uid = req.user!.uid;
        const email = req.user!.email ?? '';
        const defaultName = typeof req.user!.name === 'string' ? req.user!.name : '';
        const profile = await getOrCreateUser(uid, email, defaultName);
        const history = await getScoreHistoryForUid(uid, 10);
        res.json({ profile, history });
      } catch (error) {
        res.status(500).json({
          code: 'ACCOUNT_LOAD_FAILED',
          message: error instanceof Error ? error.message : 'Could not load your account right now.',
        });
      }
    },
  );

  app.patch(
    '/api/account/profile',
    lightRateLimit,
    requireDatabaseConfigured,
    requireAuth,
    express.json({ limit: '16kb' }),
    async (req: AuthRequest, res: Response) => {
      setNoStore(res);
      const parsedBody = accountProfileUpdateSchema.safeParse(req.body);
      if (!parsedBody.success) {
        const firstIssue = parsedBody.error.issues[0];
        res.status(400).json({
          code: 'INVALID_PROFILE',
          message: firstIssue?.message ?? 'Check your profile fields and try again.',
        });
        return;
      }

      try {
        if (!loadAccountModule) throw new Error('Account database module is unavailable.');
        const { updateUserProfile } = await loadAccountModule();
        const uid = req.user!.uid;
        const email = req.user!.email ?? '';
        const profile = await updateUserProfile(uid, email, parsedBody.data);
        res.json({ profile });
      } catch (error) {
        res.status(500).json({
          code: 'PROFILE_SAVE_FAILED',
          message: error instanceof Error ? error.message : 'Could not save your profile right now.',
        });
      }
    },
  );

  app.post(
    '/api/account/scores',
    lightRateLimit,
    requireDatabaseConfigured,
    requireAuth,
    express.json({ limit: '16kb' }),
    async (req: AuthRequest, res: Response) => {
      setNoStore(res);
      const parsedBody = scoreSnapshotSchema.safeParse(req.body);
      if (!parsedBody.success) {
        const firstIssue = parsedBody.error.issues[0];
        res.status(400).json({
          code: 'INVALID_SCORE',
          message: firstIssue?.message ?? 'Invalid score summary.',
        });
        return;
      }

      try {
        if (!loadAccountModule) throw new Error('Account database module is unavailable.');
        const { recordScoreSnapshot } = await loadAccountModule();
        const uid = req.user!.uid;
        const email = req.user!.email ?? '';
        const result = await recordScoreSnapshot(uid, email, parsedBody.data);
        res.status(201).json(result);
      } catch (error) {
        res.status(500).json({
          code: 'SCORE_SAVE_FAILED',
          message:
            error instanceof Error ? error.message : 'Could not save your score snapshot right now.',
        });
      }
    },
  );

  app.delete(
    '/api/account/me',
    lightRateLimit,
    requireDatabaseConfigured,
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      setNoStore(res);
      try {
        if (!loadAccountModule) throw new Error('Account database module is unavailable.');
        const { deleteUserAccountData } = await loadAccountModule();
        const uid = req.user!.uid;
        await deleteUserAccountData(uid);
        res.json({ deleted: true });
      } catch (error) {
        res.status(500).json({
          code: 'ACCOUNT_DELETE_FAILED',
          message:
            error instanceof Error ? error.message : 'Could not delete your account data right now.',
        });
      }
    },
  );

  // Ensure unknown API endpoints always return JSON 404 rather than SPA HTML.
  app.use('/api', (_req: Request, res: Response) => {
    setNoStore(res);
    res.status(404).json({
      code: 'NOT_FOUND',
      message: 'That API endpoint could not be found.',
    });
  });

  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err) {
      const errType = (err as { type?: string }).type;
      if (errType === 'entity.too.large') {
        setNoStore(res);
        res.status(413).json({
          code: 'TEXT_TOO_LONG',
          message: 'That pasted text is too long. Trim it to your main resume pages and try again.',
        });
        return;
      }
      if (errType === 'entity.parse.failed') {
        setNoStore(res);
        res.status(400).json({
          code: 'INVALID_REQUEST',
          message: 'Could not read that request. Try again or paste your resume text.',
        });
        return;
      }
    }
    next(err);
  });

  return app;
}
