import assert from 'node:assert/strict';
import test from 'node:test';
import {
  XP_VALUES,
  computeCurrentStreak,
  createInitialRewardsState,
  getEarnedBadgeIds,
  getLevelInfo,
  recordFixChecked,
  recordQuizFinished,
  recordResumeScored,
} from './rewards';
import { SKILLS_CATALOG, isCatalogVerifiedSkill } from './skillsCatalog';

test('awards XP for first upload and score improvements, NEVER for repeated equal/lower uploads', () => {
  const s0 = createInitialRewardsState();
  const d1 = new Date(2026, 11, 18, 12, 0, 0);

  const r1 = recordResumeScored(s0, 48, d1);
  assert.equal(r1.xpGained, XP_VALUES.FIRST_UPLOAD);
  assert.ok(r1.unlockedBadges.includes('first_upload'));

  // Repeated same score -> 0 XP
  const rSame = recordResumeScored(r1.nextState, 48, d1);
  assert.equal(rSame.xpGained, 0);
  assert.equal(rSame.reason, 'repeated_no_xp');

  // Repeated lower score -> 0 XP
  const rLower = recordResumeScored(rSame.nextState, 40, d1);
  assert.equal(rLower.xpGained, 0);
  assert.equal(rLower.nextState.bestScore, 48);

  // Genuine improvement +12 pts -> 12 * 5 + 40 bonus + score_up_10 badge
  const rUp = recordResumeScored(rLower.nextState, 60, d1);
  assert.equal(rUp.xpGained, 12 * XP_VALUES.PER_POINT_IMPROVED + XP_VALUES.SCORE_UP_10_BONUS);
  assert.ok(rUp.unlockedBadges.includes('score_up_10'));

  // Re-uploading 60 again -> 0 XP
  const rRepeatHigh = recordResumeScored(rUp.nextState, 60, d1);
  assert.equal(rRepeatHigh.xpGained, 0);
});

test('fixed_three badge unlocks only after 3 distinct fixes and resists duplicate toggling', () => {
  const s0 = createInitialRewardsState();
  const now = new Date(2026, 11, 18, 12, 0, 0);

  const f1 = recordFixChecked(s0, 'fix_a', now);
  const f1Dup = recordFixChecked(f1.nextState, 'fix_a', now);
  assert.equal(f1Dup.xpGained, 0);
  assert.equal(f1Dup.nextState.checkedFixesCount, 1);

  const f2 = recordFixChecked(f1Dup.nextState, 'fix_b', now);
  assert.equal(f2.unlockedBadges.includes('fixed_three'), false);

  const f3 = recordFixChecked(f2.nextState, 'fix_c', now);
  assert.ok(f3.unlockedBadges.includes('fixed_three'));
  assert.equal(f3.xpGained, XP_VALUES.FIXED_THREE_BONUS);
});

test('quiz_finished and 3-day streak unlock cleanly with level calculation', () => {
  let state = createInitialRewardsState();

  const day1 = recordResumeScored(state, 50, new Date(2026, 11, 18, 12, 0, 0));
  state = day1.nextState;

  const day2 = recordFixChecked(state, 'fix_1', new Date(2026, 11, 19, 12, 0, 0));
  state = day2.nextState;

  const day3 = recordQuizFinished(state, 3, 4, new Date(2026, 11, 20, 12, 0, 0));
  state = day3.nextState;

  assert.ok(day3.unlockedBadges.includes('quiz_finished'));
  assert.ok(day3.unlockedBadges.includes('three_day_streak'));
  assert.equal(computeCurrentStreak(state.activeDates, '2026-12-20'), 3);

  const earned = getEarnedBadgeIds(state);
  assert.deepEqual(earned, ['first_upload', 'quiz_finished', 'three_day_streak']);

  // Repeating quiz with same accuracy grants 0 XP
  const repeatQuiz = recordQuizFinished(state, 3, 4, new Date(2026, 11, 20, 14, 0, 0));
  assert.equal(repeatQuiz.xpGained, 0);

  // Beating quiz accuracy grants improvement XP
  const betterQuiz = recordQuizFinished(repeatQuiz.nextState, 4, 4, new Date(2026, 11, 20, 15, 0, 0));
  assert.equal(betterQuiz.xpGained, XP_VALUES.QUIZ_NEW_BEST);

  const level = getLevelInfo(betterQuiz.nextState.xp);
  assert.ok(level.level >= 2);
});

test('data/skills.json entries contain required fields, https links, and guard helper', () => {
  assert.ok(SKILLS_CATALOG.fields.length >= 4);
  for (const field of SKILLS_CATALOG.fields) {
    assert.ok(field.skills.length >= 2);
    for (const entry of field.skills) {
      assert.ok(entry.skill.length > 0);
      assert.ok(entry.whyGrowing.length > 10);
      assert.ok(entry.sourceUrl.startsWith('https://'));
      assert.ok(entry.resourceUrl.startsWith('https://'));
      assert.match(entry.lastChecked, /^\d{4}-\d{2}-\d{2}$/);
    }
  }
  assert.equal(isCatalogVerifiedSkill('SQL & Data Querying'), true);
  assert.equal(isCatalogVerifiedSkill('Unverified Hype Skill 999'), false);
});
