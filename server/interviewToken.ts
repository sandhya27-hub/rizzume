import crypto from 'node:crypto';

export type QuestionKind = 'mcq' | 'project' | 'behavioural';

export interface SecretQuestionAnswer {
  type: QuestionKind;
  difficulty: 'easy' | 'medium' | 'hard';
  skill: string;
  prompt: string;
  options?: string[];
  correctIndex?: number;
  explanation?: string;
}

export interface AnswerTokenPayload {
  iat: number;
  exp: number;
  targetRole: string;
  answers: Record<string, SecretQuestionAnswer>;
}

const TOKEN_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32);

function getEncryptionKey(): Buffer {
  const secret = process.env.INTERVIEW_TOKEN_SECRET?.trim();
  if (secret && secret.length > 0) {
    return crypto.createHash('sha256').update(secret).digest();
  }
  return EPHEMERAL_FALLBACK_KEY;
}

/**
 * Encrypts the interview answer key using AES-256-GCM so answers remain
 * opaque to the browser without needing a database or server-side session store.
 */
export function encryptAnswerToken(
  targetRole: string,
  answers: Record<string, SecretQuestionAnswer>,
  options?: { nowMs?: number; ttlMs?: number },
): string {
  const now = options?.nowMs ?? Date.now();
  const ttl = options?.ttlMs ?? TOKEN_TTL_MS;
  const payload: AnswerTokenPayload = {
    iat: now,
    exp: now + ttl,
    targetRole,
    answers,
  };

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();

  // Format: iv.authTag.ciphertext (base64url)
  return [
    iv.toString('base64url'),
    authTag.toString('base64url'),
    encrypted.toString('base64url'),
  ].join('.');
}

export function decryptAnswerToken(
  token: string,
  options?: { nowMs?: number },
): AnswerTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const iv = Buffer.from(parts[0], 'base64url');
    const authTag = Buffer.from(parts[1], 'base64url');
    const ciphertext = Buffer.from(parts[2], 'base64url');
    if (iv.length !== 12 || authTag.length !== 16 || ciphertext.length === 0) {
      return null;
    }

    const decipher = crypto.createDecipheriv('aes-256-gcm', getEncryptionKey(), iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    const parsed = JSON.parse(decrypted.toString('utf8')) as AnswerTokenPayload;

    if (
      !parsed ||
      typeof parsed.exp !== 'number' ||
      typeof parsed.answers !== 'object' ||
      parsed.answers === null
    ) {
      return null;
    }

    const now = options?.nowMs ?? Date.now();
    if (now > parsed.exp) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}
