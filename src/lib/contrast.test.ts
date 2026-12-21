import test from 'node:test';
import assert from 'node:assert/strict';
import { COLOR_SWATCHES, getContrastRatio, passesWcagAA } from './contrast';

test('all core zine color swatches meet WCAG AA normal text contrast (>= 4.5:1)', () => {
  for (const swatch of COLOR_SWATCHES) {
    const ratio = getContrastRatio(swatch.hex, swatch.onTextHex);
    assert.equal(
      passesWcagAA(ratio),
      true,
      `${swatch.name} (${swatch.hex}) with ${swatch.onTextHex} has contrast ${ratio}:1, expected >= 4.5:1`,
    );
  }
});

test('primary ink on photocopy paper exceeds AAA readability (>= 7:1)', () => {
  const ratio = getContrastRatio('#141414', '#F4F0E8');
  assert.ok(ratio >= 14, `Expected high contrast ink on paper, got ${ratio}:1`);
});

test('accent fills paired with their assigned ink pass AA', () => {
  assert.ok(getContrastRatio('#CC2C1E', '#FAF8F4') >= 4.5);
  assert.ok(getContrastRatio('#C8F135', '#141414') >= 4.5);
  assert.ok(getContrastRatio('#1F4BFF', '#FAF8F4') >= 4.5);
});
