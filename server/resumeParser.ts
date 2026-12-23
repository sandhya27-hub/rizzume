import { detectResumeFileType } from './fileType';
import {
  MAX_FILE_BYTES,
  MAX_TEXT_CHARS,
  MIN_RESUME_CHARS,
  MIN_SELECTABLE_PDF_CHARS,
  countWords,
  redactPii,
  type RedactionSummary,
} from './resumeSanitizer';

export type ResumeParseErrorCode =
  | 'EMPTY_FILE'
  | 'FILE_TOO_LARGE'
  | 'UNSUPPORTED_FILE_TYPE'
  | 'PDF_NO_SELECTABLE_TEXT'
  | 'CORRUPT_FILE'
  | 'TEXT_TOO_SHORT'
  | 'TEXT_TOO_LONG';

export class ResumeParseError extends Error {
  code: ResumeParseErrorCode;
  status: number;

  constructor(code: ResumeParseErrorCode, status: number, message: string) {
    super(message);
    this.name = 'ResumeParseError';
    this.code = code;
    this.status = status;
  }
}

export interface ParsedResumeResponse {
  source: 'pdf' | 'docx' | 'paste';
  sanitizedText: string;
  wordCount: number;
  charCount: number;
  redactions: RedactionSummary;
  containsInstructionLikeText: boolean;
}

export async function parseResumeBuffer(buffer: Buffer): Promise<ParsedResumeResponse> {
  if (!buffer || buffer.length === 0) {
    throw new ResumeParseError(
      'EMPTY_FILE',
      400,
      'That file is empty. Upload a PDF or DOCX with text, or paste your resume below.',
    );
  }

  if (buffer.length > MAX_FILE_BYTES) {
    throw new ResumeParseError(
      'FILE_TOO_LARGE',
      413,
      'That file is over 4 MB. Shrink it or paste your resume text instead.',
    );
  }

  const detectedType = detectResumeFileType(buffer);
  if (detectedType === 'unknown') {
    throw new ResumeParseError(
      'UNSUPPORTED_FILE_TYPE',
      415,
      'We checked the file contents and it is not a valid PDF or DOCX. Export as PDF/DOCX or paste your text.',
    );
  }

  let extracted = '';

  if (detectedType === 'pdf') {
    try {
      // Copy into a standalone ArrayBuffer so pdf.js never reads/detaches a pooled Node Buffer.
      const { extractText } = await import('unpdf');
      const pdfData = Uint8Array.from(buffer);
      const result = await extractText(pdfData, { mergePages: true });
      extracted = Array.isArray(result.text) ? result.text.join('\n') : String(result.text ?? '');
    } catch (err) {
      const errName = err instanceof Error ? err.name : 'UnknownError';
      console.warn(JSON.stringify({ event: 'pdf_parse_failed', errorName: errName }));
      throw new ResumeParseError(
        'CORRUPT_FILE',
        422,
        'Could not read that PDF. It may be locked or damaged. Try pasting your resume text instead.',
      );
    }

    if (extracted.replace(/\s+/g, '').length < MIN_SELECTABLE_PDF_CHARS) {
      throw new ResumeParseError(
        'PDF_NO_SELECTABLE_TEXT',
        422,
        'This PDF looks scanned or image-only, so there is no selectable text to read. Paste your resume text below and we can review it right away.',
      );
    }
  } else {
    try {
      const mammothModule = await import('mammoth');
      const mammoth =
        'extractRawText' in mammothModule
          ? mammothModule
          : (mammothModule as { default: typeof mammothModule }).default;
      const result = await mammoth.extractRawText({ buffer });
      extracted = String(result.value ?? '');
    } catch (err) {
      const errName = err instanceof Error ? err.name : 'UnknownError';
      console.warn(JSON.stringify({ event: 'docx_parse_failed', errorName: errName }));
      throw new ResumeParseError(
        'CORRUPT_FILE',
        422,
        'Could not read that DOCX file. Try saving it again or pasting your resume text instead.',
      );
    }

    if (extracted.replace(/\s+/g, '').length < MIN_RESUME_CHARS) {
      throw new ResumeParseError(
        'EMPTY_FILE',
        422,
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

export function parsePastedResumeText(rawText: string): ParsedResumeResponse {
  const trimmed = rawText.trim();

  if (trimmed.length < MIN_RESUME_CHARS) {
    throw new ResumeParseError(
      'TEXT_TOO_SHORT',
      400,
      'Paste a bit more of your resume (at least 30 characters) so we can give a fair review.',
    );
  }

  if (trimmed.length > MAX_TEXT_CHARS) {
    throw new ResumeParseError(
      'TEXT_TOO_LONG',
      413,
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
