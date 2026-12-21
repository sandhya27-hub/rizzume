export type DetectedFileType = 'pdf' | 'docx' | 'unknown';

const PDF_SIGNATURE = Buffer.from('%PDF-', 'ascii');
const ZIP_LOCAL_HEADER = Buffer.from([0x50, 0x4b, 0x03, 0x04]);

/**
 * Collects entry names from a ZIP archive buffer by walking local file headers
 * and verifying OOXML markers without extracting anything to disk.
 */
function hasDocxEntries(buffer: Buffer): boolean {
  let hasContentTypes = false;
  let hasWordDocument = false;
  let offset = 0;

  while (offset + 30 <= buffer.length) {
    // Check local file header signature PK\x03\x04
    const sig = buffer.readUInt32LE(offset);
    if (sig !== 0x04034b50) {
      break;
    }

    const compressedSize = buffer.readUInt32LE(offset + 18);
    const fileNameLen = buffer.readUInt16LE(offset + 26);
    const extraLen = buffer.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const nameEnd = nameStart + fileNameLen;

    if (nameEnd > buffer.length) break;

    const entryName = buffer.toString('utf8', nameStart, nameEnd);
    if (entryName === '[Content_Types].xml') hasContentTypes = true;
    if (entryName === 'word/document.xml') hasWordDocument = true;

    if (hasContentTypes && hasWordDocument) {
      return true;
    }

    // If data descriptor bit is set and compressedSize is 0, fall back to buffer scan below
    const flags = buffer.readUInt16LE(offset + 6);
    if ((flags & 0x08) !== 0 && compressedSize === 0) {
      break;
    }

    const next = nameEnd + extraLen + compressedSize;
    if (next <= offset) break;
    offset = next;
  }

  // Fallback scan in central directory for streaming-created DOCX files where
  // local header compressedSize is zeroed (data descriptor mode).
  if (!hasContentTypes || !hasWordDocument) {
    const contentTypesHit = buffer.indexOf(Buffer.from('[Content_Types].xml', 'utf8')) !== -1;
    const wordDocHit = buffer.indexOf(Buffer.from('word/document.xml', 'utf8')) !== -1;
    return contentTypesHit && wordDocHit;
  }

  return hasContentTypes && hasWordDocument;
}

/**
 * Inspects actual file bytes (magic numbers and OOXML structure) rather than
 * trusting file extensions or browser-reported MIME headers.
 */
export function detectResumeFileType(buffer: Buffer): DetectedFileType {
  if (!buffer || buffer.length < 5) {
    return 'unknown';
  }

  // PDF spec allows the %PDF- header anywhere in the first 1024 bytes.
  const head = buffer.subarray(0, Math.min(buffer.length, 1024));
  if (head.indexOf(PDF_SIGNATURE) !== -1) {
    return 'pdf';
  }

  // DOCX is a ZIP container containing [Content_Types].xml and word/document.xml.
  if (buffer.subarray(0, 4).equals(ZIP_LOCAL_HEADER) && hasDocxEntries(buffer)) {
    return 'docx';
  }

  return 'unknown';
}
