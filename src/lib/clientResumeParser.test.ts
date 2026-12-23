import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ClientResumeParseError,
  detectResumeFileTypeBytes,
  parsePastedResumeClient,
  parseResumeFileClient,
} from './clientResumeParser';

function buildMinimalPdf(text: string): Uint8Array {
  const safe = text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const content = `BT\n/F1 12 Tf\n72 720 Td\n(${safe}) Tj\nET\n`;
  const objs = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /MediaBox [0 0 612 792] /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${Buffer.byteLength(content, 'utf8')} >>\nstream\n${content}endstream\nendobj\n`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objs) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefStart = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objs.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(pdf, 'utf8'));
}

test('detectResumeFileTypeBytes detects PDF, DOCX ZIP markers, and rejects spoofed files', () => {
  assert.equal(detectResumeFileTypeBytes(buildMinimalPdf('hello world')), 'pdf');

  const fakeDocx = new Uint8Array(
    Buffer.concat([
      Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00]),
      Buffer.from('[Content_Types].xml word/document.xml', 'utf8'),
    ]),
  );
  assert.equal(detectResumeFileTypeBytes(fakeDocx), 'docx');

  assert.equal(detectResumeFileTypeBytes(new TextEncoder().encode('not a pdf')), 'unknown');
  assert.equal(detectResumeFileTypeBytes(new Uint8Array([])), 'unknown');
});

test('parsePastedResumeClient strips PII and validates minimum length', () => {
  assert.throws(
    () => parsePastedResumeClient('Too short'),
    (err: unknown) => err instanceof ClientResumeParseError && err.code === 'TEXT_TOO_SHORT',
  );

  const res = parsePastedResumeClient(
    'Jordan Lee jordan@example.com +1 (555) 234-5678 Built 3 SQL dashboards cutting review time by 40%.',
  );
  assert.equal(res.source, 'paste');
  assert.equal(res.redactions.emails, 1);
  assert.equal(res.redactions.phones, 1);
  assert.ok(!res.sanitizedText.includes('jordan@example.com'));
  assert.ok(res.sanitizedText.includes('SQL dashboards'));
});

test('parseResumeFileClient extracts real PDF text and strips PII locally', async () => {
  const bytes = buildMinimalPdf(
    'Jordan Lee jordan@example.com Built 3 SQL dashboards cutting weekly review time by 40 percent',
  );
  const file = new File([bytes.slice()], 'resume.pdf', { type: 'application/pdf' });
  const parsed = await parseResumeFileClient(file);
  assert.equal(parsed.source, 'pdf');
  assert.equal(parsed.redactions.emails, 1);
  assert.ok(!parsed.sanitizedText.includes('jordan@example.com'));
  assert.ok(parsed.sanitizedText.includes('SQL dashboards'));
});

test('parseResumeFileClient rejects spoofed file extensions', async () => {
  const fakeFile = new File(['just plain text'], 'fake.pdf', { type: 'application/pdf' });
  await assert.rejects(
    () => parseResumeFileClient(fakeFile),
    (err: unknown) => err instanceof ClientResumeParseError && err.code === 'UNSUPPORTED_FILE_TYPE',
  );
});
