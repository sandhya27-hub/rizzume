import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { REACTION_MAP, reactionForScoreBand } from './reactions';
import { STICKER_SPECS } from './stickers';
import { readInitialSoundEnabled } from './sound';

test('sound defaults strictly to false (off)', () => {
  assert.equal(readInitialSoundEnabled(), false);
});

test('every reaction references an existing sticker in public/stickers/ documented in CREDITS.md', () => {
  const credits = fs.readFileSync(path.resolve(process.cwd(), 'CREDITS.md'), 'utf8');
  for (const spec of Object.values(REACTION_MAP)) {
    const sticker = STICKER_SPECS[spec.stickerId];
    assert.ok(sticker, `Missing sticker spec for ${spec.stickerId}`);
    const filePath = path.resolve(process.cwd(), 'public', sticker.src.replace(/^\//, ''));
    assert.ok(fs.existsSync(filePath), `Missing sticker file: ${filePath}`);
    assert.ok(
      credits.includes(sticker.src.replace(/^\//, '')),
      `Sticker not documented in CREDITS.md: ${sticker.src}`,
    );
    assert.ok(spec.captionGenz.length > 0);
    assert.ok(spec.captionPlain.length > 0);
  }
});

test('score bands map cleanly to distinct reaction triggers', () => {
  assert.equal(reactionForScoreBand('draft').trigger, 'score_draft');
  assert.equal(reactionForScoreBand('mid').trigger, 'score_mid');
  assert.equal(reactionForScoreBand('solid').trigger, 'score_solid');
  assert.equal(reactionForScoreBand('ate').trigger, 'score_ate');
});
