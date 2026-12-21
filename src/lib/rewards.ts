export const REWARDS_STORAGE_KEY = 'rizzume_rewards_v1';

export type BadgeId =
  | 'first_upload'
  | 'fixed_three'
  | 'score_up_10'
  | 'quiz_finished'
  | 'three_day_streak';

export interface RewardsState {
  version: 1;
  xp: number;
  baselineScore: number | null;
  bestScore: number | null;
  checkedFixesCount: number;
  checkedFixIds: string[];
  quizzesCompleted: number;
  bestQuizCorrectRatio: number | null;
  activeDates: string[]; // Unique YYYY-MM-DD local dates with meaningful action
  badges: Partial<Record<BadgeId, string>>; // badgeId -> ISO unlocked timestamp
}

export interface LevelInfo {
  level: number;
  titleGenz: string;
  titlePlain: string;
  minXp: number;
  nextLevelXp: number | null;
  progressPercent: number;
}

export interface RewardEventResult {
  nextState: RewardsState;
  xpGained: number;
  unlockedBadges: BadgeId[];
  reason:
    | 'first_upload'
    | 'score_improved'
    | 'repeated_no_xp'
    | 'fix_checked'
    | 'quiz_completed'
    | 'quiz_improved'
    | 'streak_unlocked';
}

export const BADGE_ORDER: BadgeId[] = [
  'first_upload',
  'fixed_three',
  'score_up_10',
  'quiz_finished',
  'three_day_streak',
];

export const XP_VALUES = {
  FIRST_UPLOAD: 25,
  PER_POINT_IMPROVED: 5,
  SCORE_UP_10_BONUS: 40,
  FIXED_THREE_BONUS: 60,
  QUIZ_FINISHED: 50,
  QUIZ_NEW_BEST: 20,
  THREE_DAY_STREAK_BONUS: 75,
} as const;

const LEVELS: Array<{
  level: number;
  minXp: number;
  titleGenz: string;
  titlePlain: string;
}> = [
  { level: 1, minXp: 0, titleGenz: 'Draft Mode', titlePlain: 'Getting Started' },
  { level: 2, minXp: 100, titleGenz: 'Editing Era', titlePlain: 'Active Editor' },
  { level: 3, minXp: 225, titleGenz: 'Sharp Bullets', titlePlain: 'Strong Writer' },
  { level: 4, minXp: 400, titleGenz: 'Interview Ready', titlePlain: 'Interview Ready' },
  { level: 5, minXp: 625, titleGenz: 'No Crumbs', titlePlain: 'Top Prep' },
];

export function createInitialRewardsState(): RewardsState {
  return {
    version: 1,
    xp: 0,
    baselineScore: null,
    bestScore: null,
    checkedFixesCount: 0,
    checkedFixIds: [],
    quizzesCompleted: 0,
    bestQuizCorrectRatio: null,
    activeDates: [],
    badges: {},
  };
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateKey(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

/**
 * Computes longest consecutive-day streak ending at the most recent active date.
 */
export function computeCurrentStreak(activeDates: string[], todayKey: string = getLocalDateKey()): number {
  if (activeDates.length === 0) return 0;
  const unique = Array.from(new Set(activeDates)).sort();
  const latest = unique[unique.length - 1];
  const dayMs = 86_400_000;
  const gapFromToday = Math.round((parseDateKey(todayKey) - parseDateKey(latest)) / dayMs);
  if (gapFromToday > 1) return 0;

  let streak = 1;
  for (let i = unique.length - 1; i > 0; i -= 1) {
    const diff = Math.round((parseDateKey(unique[i]) - parseDateKey(unique[i - 1])) / dayMs);
    if (diff === 1) {
      streak += 1;
    } else if (diff > 1) {
      break;
    }
  }
  return streak;
}

export function computeLongestStreak(activeDates: string[]): number {
  if (activeDates.length === 0) return 0;
  const unique = Array.from(new Set(activeDates)).sort();
  const dayMs = 86_400_000;
  let longest = 1;
  let run = 1;
  for (let i = 1; i < unique.length; i += 1) {
    const diff = Math.round((parseDateKey(unique[i]) - parseDateKey(unique[i - 1])) / dayMs);
    if (diff === 1) {
      run += 1;
      if (run > longest) longest = run;
    } else if (diff > 1) {
      run = 1;
    }
  }
  return longest;
}

export function getLevelInfo(xp: number): LevelInfo {
  const safeXp = Math.max(0, Math.floor(xp));
  let current = LEVELS[0];
  let next: (typeof LEVELS)[number] | null = LEVELS[1] ?? null;

  for (let i = 0; i < LEVELS.length; i += 1) {
    if (safeXp >= LEVELS[i].minXp) {
      current = LEVELS[i];
      next = LEVELS[i + 1] ?? null;
    }
  }

  if (!next) {
    return {
      level: current.level,
      titleGenz: current.titleGenz,
      titlePlain: current.titlePlain,
      minXp: current.minXp,
      nextLevelXp: null,
      progressPercent: 100,
    };
  }

  const span = next.minXp - current.minXp;
  const progressPercent = Math.max(
    0,
    Math.min(100, Math.round(((safeXp - current.minXp) / span) * 100)),
  );

  return {
    level: current.level,
    titleGenz: current.titleGenz,
    titlePlain: current.titlePlain,
    minXp: current.minXp,
    nextLevelXp: next.minXp,
    progressPercent,
  };
}

function recordActiveDate(
  state: RewardsState,
  now: Date,
): { activeDates: string[]; badges: Partial<Record<BadgeId, string>>; xpBonus: number; unlocked: BadgeId[] } {
  const todayKey = getLocalDateKey(now);
  const activeDates = state.activeDates.includes(todayKey)
    ? state.activeDates
    : [...state.activeDates, todayKey].sort().slice(-30);

  const badges = { ...state.badges };
  const unlocked: BadgeId[] = [];
  let xpBonus = 0;

  if (!badges.three_day_streak && computeLongestStreak(activeDates) >= 3) {
    badges.three_day_streak = now.toISOString();
    unlocked.push('three_day_streak');
    xpBonus += XP_VALUES.THREE_DAY_STREAK_BONUS;
  }

  return { activeDates, badges, xpBonus, unlocked };
}

/**
 * Awards XP strictly for first upload OR beating your previous best score.
 * Repeated uploads with equal or lower scores earn ZERO XP.
 */
export function recordResumeScored(
  state: RewardsState,
  score: number,
  now: Date = new Date(),
): RewardEventResult {
  const safeScore = Math.max(0, Math.min(100, Math.round(score)));
  const dayUpdate = recordActiveDate(state, now);
  const unlocked = [...dayUpdate.unlocked];
  const badges = { ...dayUpdate.badges };
  let xpGained = dayUpdate.xpBonus;
  let reason: RewardEventResult['reason'] = 'repeated_no_xp';

  const isFirst = state.bestScore === null || state.baselineScore === null;

  if (isFirst) {
    if (!badges.first_upload) {
      badges.first_upload = now.toISOString();
      unlocked.push('first_upload');
      xpGained += XP_VALUES.FIRST_UPLOAD;
    }
    return {
      nextState: {
        ...state,
        xp: state.xp + xpGained,
        baselineScore: safeScore,
        bestScore: safeScore,
        activeDates: dayUpdate.activeDates,
        badges,
      },
      xpGained,
      unlockedBadges: unlocked,
      reason: 'first_upload',
    };
  }

  const prevBest = state.bestScore ?? safeScore;
  const baseline = state.baselineScore ?? prevBest;
  const newBest = Math.max(prevBest, safeScore);

  if (safeScore > prevBest) {
    const delta = safeScore - prevBest;
    xpGained += delta * XP_VALUES.PER_POINT_IMPROVED;
    reason = 'score_improved';

    if (!badges.score_up_10 && safeScore - baseline >= 10) {
      badges.score_up_10 = now.toISOString();
      unlocked.push('score_up_10');
      xpGained += XP_VALUES.SCORE_UP_10_BONUS;
    }
  } else if (dayUpdate.unlocked.length > 0) {
    reason = 'streak_unlocked';
  }

  return {
    nextState: {
      ...state,
      xp: state.xp + xpGained,
      baselineScore: baseline,
      bestScore: newBest,
      activeDates: dayUpdate.activeDates,
      badges,
    },
    xpGained,
    unlockedBadges: unlocked,
    reason,
  };
}

/**
 * Records a user marking a concrete fix line as completed.
 * Unchecking/re-checking the same fixId never double-awards XP.
 */
export function recordFixChecked(
  state: RewardsState,
  fixId: string,
  now: Date = new Date(),
): RewardEventResult {
  if (state.checkedFixIds.includes(fixId)) {
    return {
      nextState: state,
      xpGained: 0,
      unlockedBadges: [],
      reason: 'repeated_no_xp',
    };
  }

  const dayUpdate = recordActiveDate(state, now);
  const badges = { ...dayUpdate.badges };
  const unlocked = [...dayUpdate.unlocked];
  let xpGained = dayUpdate.xpBonus;

  const checkedFixIds = [...state.checkedFixIds, fixId].slice(-100);
  const checkedFixesCount = state.checkedFixesCount + 1;

  if (!badges.fixed_three && checkedFixesCount >= 3) {
    badges.fixed_three = now.toISOString();
    unlocked.push('fixed_three');
    xpGained += XP_VALUES.FIXED_THREE_BONUS;
  }

  return {
    nextState: {
      ...state,
      xp: state.xp + xpGained,
      checkedFixesCount,
      checkedFixIds,
      activeDates: dayUpdate.activeDates,
      badges,
    },
    xpGained,
    unlockedBadges: unlocked,
    reason: 'fix_checked',
  };
}

/**
 * Awards XP for finishing the quiz the first time, or beating your best MCQ accuracy.
 */
export function recordQuizFinished(
  state: RewardsState,
  mcqCorrect: number,
  mcqTotal: number,
  now: Date = new Date(),
): RewardEventResult {
  const dayUpdate = recordActiveDate(state, now);
  const badges = { ...dayUpdate.badges };
  const unlocked = [...dayUpdate.unlocked];
  let xpGained = dayUpdate.xpBonus;
  let reason: RewardEventResult['reason'] = 'repeated_no_xp';

  const ratio = mcqTotal > 0 ? Math.round((mcqCorrect / mcqTotal) * 100) / 100 : 0;
  const isFirstQuiz = state.quizzesCompleted === 0;

  if (isFirstQuiz && !badges.quiz_finished) {
    badges.quiz_finished = now.toISOString();
    unlocked.push('quiz_finished');
    xpGained += XP_VALUES.QUIZ_FINISHED;
    reason = 'quiz_completed';
  } else if (
    state.bestQuizCorrectRatio !== null &&
    ratio > state.bestQuizCorrectRatio
  ) {
    xpGained += XP_VALUES.QUIZ_NEW_BEST;
    reason = 'quiz_improved';
  } else if (dayUpdate.unlocked.length > 0) {
    reason = 'streak_unlocked';
  }

  const bestQuizCorrectRatio =
    state.bestQuizCorrectRatio === null
      ? ratio
      : Math.max(state.bestQuizCorrectRatio, ratio);

  return {
    nextState: {
      ...state,
      xp: state.xp + xpGained,
      quizzesCompleted: state.quizzesCompleted + 1,
      bestQuizCorrectRatio,
      activeDates: dayUpdate.activeDates,
      badges,
    },
    xpGained,
    unlockedBadges: unlocked,
    reason,
  };
}

export function loadRewardsState(): RewardsState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createInitialRewardsState();
    }
    const raw = window.localStorage.getItem(REWARDS_STORAGE_KEY);
    if (!raw) return createInitialRewardsState();
    const parsed = JSON.parse(raw) as Partial<RewardsState>;
    if (parsed.version !== 1 || typeof parsed.xp !== 'number') {
      return createInitialRewardsState();
    }
    return {
      version: 1,
      xp: Math.max(0, Math.floor(parsed.xp)),
      baselineScore: typeof parsed.baselineScore === 'number' ? parsed.baselineScore : null,
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : null,
      checkedFixesCount:
        typeof parsed.checkedFixesCount === 'number' ? parsed.checkedFixesCount : 0,
      checkedFixIds: Array.isArray(parsed.checkedFixIds) ? parsed.checkedFixIds : [],
      quizzesCompleted:
        typeof parsed.quizzesCompleted === 'number' ? parsed.quizzesCompleted : 0,
      bestQuizCorrectRatio:
        typeof parsed.bestQuizCorrectRatio === 'number'
          ? parsed.bestQuizCorrectRatio
          : null,
      activeDates: Array.isArray(parsed.activeDates) ? parsed.activeDates : [],
      badges: parsed.badges && typeof parsed.badges === 'object' ? parsed.badges : {},
    };
  } catch {
    return createInitialRewardsState();
  }
}

export function saveRewardsState(state: RewardsState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(REWARDS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function clearRewardsState(): RewardsState {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(REWARDS_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
  return createInitialRewardsState();
}

export function getEarnedBadgeIds(state: RewardsState): BadgeId[] {
  return BADGE_ORDER.filter((id) => Boolean(state.badges[id]));
}
