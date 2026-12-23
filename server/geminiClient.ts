import type { GoogleGenAI } from '@google/genai';

/**
 * Default model chosen after checking available models in the SDK registry and
 * benchmarking latency. `gemini-3.8-flash` is not listed for text generation;
 * `gemini-3.5-flash-lite` supports structured JSON at ~3s latency (well under
 * the 60s UX budget). Override anytime via GEMINI_MODEL.
 */
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const DEFAULT_GEMINI_TIMEOUT_MS = 25_000;

const MODEL_NAME_PATTERN = /^gemini-[a-z0-9.-]+$/i;

export function resolveGeminiModel(): string {
  const configured = process.env.GEMINI_MODEL?.trim();
  if (configured && MODEL_NAME_PATTERN.test(configured)) {
    return configured;
  }
  return DEFAULT_GEMINI_MODEL;
}

export function resolveGeminiTimeoutMs(): number {
  const raw = process.env.GEMINI_TIMEOUT_MS?.trim();
  if (!raw) return DEFAULT_GEMINI_TIMEOUT_MS;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1000) return DEFAULT_GEMINI_TIMEOUT_MS;
  return Math.min(parsed, 120_000);
}

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number = resolveGeminiTimeoutMs(),
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('GEMINI_TIMEOUT'));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export interface ClassifiedGeminiError {
  code: string;
  status: number;
  message: string;
}

export function classifyGeminiError(err: unknown): ClassifiedGeminiError {
  const message = err instanceof Error ? err.message : String(err ?? '');
  const lower = message.toLowerCase();

  if (message === 'GEMINI_API_KEY_MISSING') {
    return {
      code: 'API_KEY_MISSING',
      status: 500,
      message: 'The server is missing GEMINI_API_KEY. Add it in your hosting environment variables (Vercel, Cloud Run, or AI Studio Secrets) and redeploy.',
    };
  }
  if (message === 'GEMINI_TIMEOUT' || lower.includes('timeout') || lower.includes('aborted')) {
    return {
      code: 'UPSTREAM_TIMEOUT',
      status: 504,
      message: 'That took longer than expected and timed out. Your resume is still loaded — try again.',
    };
  }
  if (
    message.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return {
      code: 'RATE_LIMITED',
      status: 429,
      message: 'The reviewer hit a temporary quota limit. Wait a minute and try again.',
    };
  }
  if (message.includes('403') || message.includes('API_KEY_INVALID')) {
    return {
      code: 'API_KEY_INVALID',
      status: 403,
      message: 'The Gemini API key could not be verified. Check it in Settings > Secrets.',
    };
  }
  if (message.includes('404') || message.includes('NOT_FOUND')) {
    return {
      code: 'MODEL_NOT_FOUND',
      status: 502,
      message: 'The configured Gemini model is unavailable. Set GEMINI_MODEL to an available Gemini model.',
    };
  }
  return {
    code: 'UPSTREAM_ERROR',
    status: 502,
    message: 'Could not reach the resume reviewer right now. Please try again.',
  };
}

let cachedClient: GoogleGenAI | null = null;

export async function getGeminiClient(): Promise<GoogleGenAI> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  if (!cachedClient) {
    const { GoogleGenAI: GoogleGenAICtor } = await import('@google/genai');
    cachedClient = new GoogleGenAICtor({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedClient;
}
