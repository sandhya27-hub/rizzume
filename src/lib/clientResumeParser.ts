import {
  MAX_FILE_BYTES,
  MAX_TEXT_CHARS,
  MIN_RESUME_CHARS,
  MIN_SELECTABLE_PDF_CHARS,
  countWords,
  redactPii,
  type RedactionSummary,
} from '../../server/resumeSanitizer';

export type ClientResumeErrorCode =
  | 'EMPTY_FILE'
  | 'FILE_TOO_LARGE'
  | 'UNSUPPORTED_FILE_TYPE'
  | 'PDF_NO_SELECTABLE_TEXT'
  | 'CORRUPT_FILE'
  | 'TEXT_TOO_SHORT'
  | 'TEXT_TOO_LONG';

export class ClientResumeParseError extends Error {
  code: ClientResumeErrorCode;

  constructor(code: ClientResumeErrorCode, message: string) {
    super(message);
    this.name = 'ClientResumeParseError';
    this.code = code;
  }
}

export interface ClientParsedResume {
  source: 'pdf' | 'docx' | 'paste';
  sanitizedText: string;
  wordCount: number;
  charCount: number;
  redactions: RedactionSummary;
  containsInstructionLikeText: boolean;
}

const PDF_SIG = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
const ZIP_SIG = [0x50, 0x4b, 0x03, 0x04]; // PK\x03\x04
const CONTENT_TYPES_NEEDLE = new TextEncoder().encode('[Content_Types].xml');
const WORD_DOC_NEEDLE = new TextEncoder().encode('word/document.xml');

function indexOfBytes(haystack: Uint8Array, needle: readonly number[] | Uint8Array): number {
  const nLen = needle.length;
  if (nLen === 0 || haystack.length < nLen) return -1;
  const limit = haystack.length - nLen;
  outer: for (let i = 0; i <= limit; i += 1) {
    for (let j = 0; j < nLen; j += 1) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return i;
  }
  return -1;
}

export function detectResumeFileTypeBytes(bytes: Uint8Array): 'pdf' | 'docx' | 'unknown' {
  if (!bytes || bytes.length < 5) return 'unknown';

  const head = bytes.subarray(0, Math.min(bytes.length, 1024));
  if (indexOfBytes(head, PDF_SIG) !== -1) {
    return 'pdf';
  }

  const startsWithZip =
    bytes[0] === ZIP_SIG[0] &&
    bytes[1] === ZIP_SIG[1] &&
    bytes[2] === ZIP_SIG[2] &&
    bytes[3] === ZIP_SIG[3];

  if (
    startsWithZip &&
    indexOfBytes(bytes, CONTENT_TYPES_NEEDLE) !== -1 &&
    indexOfBytes(bytes, WORD_DOC_NEEDLE) !== -1
  ) {
    return 'docx';
  }

  return 'unknown';
}

export function parsePastedResumeClient(rawText: string): ClientParsedResume {
  const trimmed = rawText.trim();

  if (trimmed.length < MIN_RESUME_CHARS) {
    throw new ClientResumeParseError(
      'TEXT_TOO_SHORT',
      'Paste a bit more of your resume (at least 30 characters) so we can give a fair review.',
    );
  }

  if (trimmed.length > MAX_TEXT_CHARS) {
    throw new ClientResumeParseError(
      'TEXT_TOO_LONG',
      'That pasted text is too long. Trim it to your main resume pages and try again.',
    );
  }

  const sanitized = redactPii(trimmed);
  return {
    source: 'paste',
    sanitizedText: sanitized.sanitizedText,
    wordCount: countWords(sanitized.sanitizedText),
    charCount: sanitized.sanitizedText.length,
    redactions: sanitized.redactions,
    containsInstructionLikeText: sanitized.containsInstructionLikeText,
  };
}

/**
 * Browser-side fallback parser used only when POST /api/resume/parse is
 * unreachable (e.g. non-JSON 404/502+ from a proxy or static deploy).
 * Validates magic bytes, extracts text via lazy-loaded unpdf/mammoth, and
 * runs the exact same PII redaction locally in memory.
 */
export async function parseResumeFileClient(file: File): Promise<ClientParsedResume> {
  if (file.size === 0) {
    throw new ClientResumeParseError(
      'EMPTY_FILE',
      'That file is empty. Upload a PDF or DOCX with text, or paste your resume below.',
    );
  }

  if (file.size > MAX_FILE_BYTES) {
    throw new ClientResumeParseError(
      'FILE_TOO_LARGE',
      'That file is over 4 MB. Shrink it or paste your resume text instead.',
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  const detectedType = detectResumeFileTypeBytes(bytes);

  if (detectedType === 'unknown') {
    throw new ClientResumeParseError(
      'UNSUPPORTED_FILE_TYPE',
      'We checked the file contents and it is not a valid PDF or DOCX. Export as PDF/DOCX or paste your text.',
    );
  }

  let extracted = '';

  if (detectedType === 'pdf') {
    try {
      const { extractText } = await import('unpdf');
      const result = await extractText(bytes.slice(), { mergePages: true });
      extracted = Array.isArray(result.text) ? result.text.join('\n') : String(result.text ?? '');
    } catch {
      throw new ClientResumeParseError(
        'CORRUPT_FILE',
        'Could not read that PDF. It may be locked or damaged. Try pasting your resume text instead.',
      );
    }

    if (extracted.replace(/\s+/g, '').length < MIN_SELECTABLE_PDF_CHARS) {
      throw new ClientResumeParseError(
        'PDF_NO_SELECTABLE_TEXT',
        'This PDF looks scanned or image-only, so there is no selectable text to read. Paste your resume text below and we can review it right away.',
      );
    }
  } else {
    try {
      const mammothModule = await import('mammoth');
      const mammoth =
        'extractRawText' in mammothModule ? mammothModule : (mammothModule as { default: typeof mammothModule }).default;
      const result = await mammoth.extractRawText({ arrayBuffer });
      extracted = String(result.value ?? '');
    } catch {
      throw new ClientResumeParseError(
        'CORRUPT_FILE',
        'Could not read that DOCX file. Try saving it again or pasting your resume text instead.',
      );
    }

    if (extracted.replace(/\s+/g, '').length < MIN_RESUME_CHARS) {
      throw new ClientResumeParseError(
        'EMPTY_FILE',
        'That DOCX file has almost no readable text. Check the file or paste your resume below.',
      );
    }
  }

  if (extracted.length > MAX_TEXT_CHARS) {
    extracted = extracted.slice(0, MAX_TEXT_CHARS);
  }

  const sanitized = redactPii(extracted);
  return {
    source: detectedType,
    sanitizedText: sanitized.sanitizedText,
    wordCount: countWords(sanitized.sanitizedText),
    charCount: sanitized.sanitizedText.length,
    redactions: sanitized.redactions,
    containsInstructionLikeText: sanitized.containsInstructionLikeText,
  };
}
