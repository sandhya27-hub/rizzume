import test from 'node:test';
import assert from 'node:assert/strict';
import { COPY } from './copy';

const BANNED_TERMS = ['ai-powered', 'unlock', 'elevate', 'supercharge'];

function collectEntries(obj: unknown, path = ''): Array<{ path: string; genz: string; plain: string }> {
  if (!obj || typeof obj !== 'object') return [];
  const record = obj as Record<string, unknown>;
  if (typeof record.genz === 'string' && typeof record.plain === 'string') {
    return [{ path, genz: record.genz, plain: record.plain }];
  }
  return Object.entries(record).flatMap(([key, value]) =>
    collectEntries(value, path ? `${path}.${key}` : key),
  );
}

test('every copy entry provides non-empty Gen Z and Plain versions', () => {
  const entries = collectEntries(COPY);
  assert.ok(entries.length > 20, 'Expected substantial UI copy entries');
  for (const entry of entries) {
    assert.ok(entry.genz.trim().length > 0, `Empty genz copy at ${entry.path}`);
    assert.ok(entry.plain.trim().length > 0, `Empty plain copy at ${entry.path}`);
  }
});

test('zero banned marketing words appear anywhere in UI copy', () => {
  const entries = collectEntries(COPY);
  for (const entry of entries) {
    for (const term of BANNED_TERMS) {
      assert.equal(
        entry.genz.toLowerCase().includes(term),
        false,
        `Banned term "${term}" found in ${entry.path}.genz: "${entry.genz}"`,
      );
      assert.equal(
        entry.plain.toLowerCase().includes(term),
        false,
        `Banned term "${term}" found in ${entry.path}.plain: "${entry.plain}"`,
      );
    }
  }
});
