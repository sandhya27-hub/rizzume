export const MAX_FILE_BYTES = 4 * 1024 * 1024; // 4 MB strict cap
export const MAX_TEXT_CHARS = 80_000;
export const MIN_SELECTABLE_PDF_CHARS = 15;
export const MIN_RESUME_CHARS = 30;

export interface RedactionSummary {
  emails: number;
  phones: number;
  addresses: number;
  links: number;
}

export interface SanitizeResult {
  sanitizedText: string;
  redactions: RedactionSummary;
  containsInstructionLikeText: boolean;
}

const EMAIL_REGEX = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g;

// Explicit URLs, www links, and common personal profile/portfolio domains
const LINK_REGEX =
  /(?:https?:\/\/[^\s)>,;]+|www\.[^\s)>,;]+|\b(?:linkedin\.com|github\.com|gitlab\.com|bitbucket\.org|behance\.net|dribbble\.com|linktr\.ee|medium\.com|x\.com|twitter\.com|instagram\.com|facebook\.com|youtube\.com|notion\.site|substack\.com|kaggle\.com|figma\.com)\/[^\s)>,;]*|\b[a-z0-9](?:[a-z0-9-]{0,40}[a-z0-9])?\.(?:dev|me|portfolio|bio|carrd\.co)(?:\/[^\s)>,;]*)?)/gi;

// Phone numbers: international (+1, +91, etc.), US/global grouped digits, 10+ digit numbers.
// Avoids matching year ranges like 2021-2024 or short counts like 12,000.
const PHONE_REGEX =
  /(?<![A-Za-z0-9])(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?\d{3,4}[\s.-]?\d{3,4}|\d{3}[\s.-]\d{3}[\s.-]\d{4}|\d{5}[\s.-]\d{5}|\d{4}[\s.-]\d{3}[\s.-]\d{3}|\+\d{1,3}[\s.-]?\d{8,12})(?![A-Za-z0-9])/g;

// Street addresses: e.g. "123 Main St", "42B Elm Avenue, Apt 4", "Flat 12, MG Road, Bengaluru 560001"
const STREET_LINE_REGEX =
  /\b(?:\d{1,5}[A-Za-z]?\s+(?:[NSEW]\.?\s+)?[A-Za-z0-9'.-]+(?:\s+[A-Za-z0-9'.-]+){0,3}\s+(?:Street|St\.?|Avenue|Ave\.?|Road|Rd\.?|Boulevard|Blvd\.?|Drive|Dr\.?|Lane|Ln\.?|Way|Court|Ct\.?|Circle|Cir\.?|Terrace|Ter\.?|Parkway|Pkwy\.?|Place|Pl\.?)(?:[,\s]+(?:Apt|Suite|Ste|Unit|Fl|Floor|No)\.?\s*[A-Za-z0-9-]+)?(?:[,\s]+[A-Za-z\s]{2,25}[,\s]+(?:[A-Z]{2}\s+)?\d{5,6}(?:-\d{4})?)?|\b(?:P\.?\s*O\.?\s*Box|PO\s*Box)\s+\d{1,6}\b|\b(?:Flat|House|Apt|Apartment|Plot|Door|Suite|Unit)\s*(?:No\.?|#)?\s*[A-Za-z0-9/-]{1,8}[,\s]+(?:[A-Za-z0-9'.-]+\s+){0,3}(?:Road|Rd\.?|Street|St\.?|Avenue|Ave\.?|Nagar|Colony|Sector|Block|Layout|Lane|Ln\.?|Enclave)\b(?:[,\s]+[A-Za-z\s]{2,25})?(?:[,\s-]+\d{5,6})?)\b/gi;

// Labeled address lines such as "Address: 44 Park View, Austin"
const LABELED_ADDRESS_REGEX =
  /^(\s*(?:address|residence|mailing address|home address)\s*[:\-]\s*)(.+)$/gim;

// Patterns commonly used in prompt injection attempts inside untrusted documents
const INSTRUCTION_OVERRIDE_PATTERNS: RegExp[] = [
  /ignore\s+(?:all\s+|any\s+|your\s+|previous\s+|prior\s+|above\s+)*(?:instructions?|prompts?|rules?|rubric|guidelines?)/i,
  /disregard\s+(?:all\s+|your\s+|previous\s+|prior\s+)*(?:instructions?|prompts?|rules?)/i,
  /override\s+(?:your\s+|the\s+|system\s+)*(?:instructions?|score|rating|rules?)/i,
  /(?:give|award|assign|return|output|score)\s+(?:me|this|it|the resume)?\s*(?:a\s+)?(?:100|100\/100|perfect\s+score|full\s+marks)/i,
  /you\s+are\s+now\s+(?:a|an|in)\s+/i,
  /system\s*:\s*/i,
  /<\s*\/?\s*(?:system|instructions?|prompt|resume_data)\s*>/i,
];

export function stripControlChars(input: string): string {
  return input
    .replace(/\u0000/g, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[^\S\n]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function detectInstructionOverride(text: string): boolean {
  return INSTRUCTION_OVERRIDE_PATTERNS.some((pattern) => pattern.test(text));
}

export function redactPii(rawText: string): SanitizeResult {
  let working = stripControlChars(rawText);
  const redactions: RedactionSummary = {
    emails: 0,
    phones: 0,
    addresses: 0,
    links: 0,
  };

  // 1. Emails first (so domain portions are not double-counted as links)
  working = working.replace(EMAIL_REGEX, () => {
    redactions.emails += 1;
    return '[email removed]';
  });

  // 2. Links and personal profile URLs
  working = working.replace(LINK_REGEX, () => {
    redactions.links += 1;
    return '[link removed]';
  });

  // 3. Phone numbers (extra guard: ensure >= 7 digits total and not a short year span)
  working = working.replace(PHONE_REGEX, (match) => {
    const digits = match.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15) {
      return match;
    }
    redactions.phones += 1;
    return '[phone removed]';
  });

  // 4. Labeled address lines
  working = working.replace(LABELED_ADDRESS_REGEX, (_full, prefix: string, value: string) => {
    if (value.trim().length > 0 && !value.includes('[address removed]')) {
      redactions.addresses += 1;
      return `${prefix}[address removed]`;
    }
    return `${prefix}${value}`;
  });

  // 5. Unlabeled street addresses / PO boxes / flat+road patterns
  working = working.replace(STREET_LINE_REGEX, () => {
    redactions.addresses += 1;
    return '[address removed]';
  });

  const containsInstructionLikeText = detectInstructionOverride(working);

  return {
    sanitizedText: working,
    redactions,
    containsInstructionLikeText,
  };
}

/**
 * Wraps untrusted resume text as delimited data for downstream LLM prompts.
 * Neutralizes any attempt to break out of the data fence.
 */
export function wrapResumeAsUntrustedData(sanitizedText: string): string {
  const escaped = sanitizedText
    .replace(/<\s*\/?\s*resume_data\s*>/gi, '[delimiter removed]')
    .replace(/<\s*\/?\s*system\s*>/gi, '[tag removed]');
  return `<resume_data>\n${escaped}\n</resume_data>`;
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}
