import type { StickerId } from './stickers';
import type { SoundEffectKind } from './sound';

export type ReactionTrigger =
  | 'score_draft'
  | 'score_mid'
  | 'score_solid'
  | 'score_ate'
  | 'first_upload'
  | 'fix_done'
  | 'fixed_three'
  | 'score_up_10'
  | 'quiz_finished'
  | 'three_day_streak';

export interface ReactionSpec {
  trigger: ReactionTrigger;
  stickerId: StickerId;
  tone: 'lime' | 'cobalt' | 'tomato';
  tilt: number;
  sound: SoundEffectKind;
  captionGenz: string;
  captionPlain: string;
}

/**
 * Single source of truth mapping user milestones to ONE local sticker reaction.
 * Only references assets inside public/stickers/ documented in CREDITS.md.
 */
export const REACTION_MAP: Record<ReactionTrigger, ReactionSpec> = {
  score_draft: {
    trigger: 'score_draft',
    stickerId: 'roastSafe',
    tone: 'tomato',
    tilt: -3,
    sound: 'stamp',
    captionGenz: 'Rough draft, solid fixes waiting below.',
    captionPlain: 'Early draft — start with fix #1 below.',
  },
  score_mid: {
    trigger: 'score_mid',
    stickerId: 'roastSafe',
    tone: 'tomato',
    tilt: -3,
    sound: 'stamp',
    captionGenz: 'Fixable with a few sharp swaps.',
    captionPlain: 'Targeted edits below will raise clarity.',
  },
  score_solid: {
    trigger: 'score_solid',
    stickerId: 'freshCut',
    tone: 'cobalt',
    tilt: 3,
    sound: 'stamp',
    captionGenz: 'Solid base — time to tighten the proof.',
    captionPlain: 'Strong foundation ready for final edits.',
  },
  score_ate: {
    trigger: 'score_ate',
    stickerId: 'receipts',
    tone: 'lime',
    tilt: -2,
    sound: 'streak',
    captionGenz: 'Clean receipts across the page.',
    captionPlain: 'Strong evidence across key criteria.',
  },
  first_upload: {
    trigger: 'first_upload',
    stickerId: 'zeroStored',
    tone: 'cobalt',
    tilt: -3,
    sound: 'stamp',
    captionGenz: 'First review done, zero stored.',
    captionPlain: 'First resume review complete.',
  },
  fix_done: {
    trigger: 'fix_done',
    stickerId: 'receipts',
    tone: 'lime',
    tilt: 2,
    sound: 'fix',
    captionGenz: 'One line sharper.',
    captionPlain: 'Fix marked complete.',
  },
  fixed_three: {
    trigger: 'fixed_three',
    stickerId: 'receipts',
    tone: 'lime',
    tilt: -2,
    sound: 'streak',
    captionGenz: '3 lines upgraded. Badge stamped.',
    captionPlain: '3 fixes completed. Badge earned.',
  },
  score_up_10: {
    trigger: 'score_up_10',
    stickerId: 'freshCut',
    tone: 'lime',
    tilt: 3,
    sound: 'streak',
    captionGenz: 'Up 10+ points. Real glow-up.',
    captionPlain: 'Score improved by 10 or more points.',
  },
  quiz_finished: {
    trigger: 'quiz_finished',
    stickerId: 'receipts',
    tone: 'cobalt',
    tilt: -2,
    sound: 'streak',
    captionGenz: 'Full quiz wrapped. Good reps.',
    captionPlain: 'Interview practice session complete.',
  },
  three_day_streak: {
    trigger: 'three_day_streak',
    stickerId: 'freshCut',
    tone: 'lime',
    tilt: 3,
    sound: 'streak',
    captionGenz: '3 days straight. Streak stamped.',
    captionPlain: '3 consecutive active days reached.',
  },
};

export function reactionForScoreBand(
  bandId: 'draft' | 'mid' | 'solid' | 'ate',
): ReactionSpec {
  switch (bandId) {
    case 'ate':
      return REACTION_MAP.score_ate;
    case 'solid':
      return REACTION_MAP.score_solid;
    case 'mid':
      return REACTION_MAP.score_mid;
    case 'draft':
    default:
      return REACTION_MAP.score_draft;
  }
}
