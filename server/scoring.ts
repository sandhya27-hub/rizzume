export type CriterionKey =
  | 'impactAndNumbers'
  | 'relevanceToRole'
  | 'skillsEvidence'
  | 'structureAndAts'
  | 'languageAndTypos';

export const CRITERION_WEIGHTS: Record<CriterionKey, number> = {
  impactAndNumbers: 30,
  relevanceToRole: 25,
  skillsEvidence: 20,
  structureAndAts: 15,
  languageAndTypos: 10,
};

export interface CriterionRatings {
  impactAndNumbers: number;
  relevanceToRole: number;
  skillsEvidence: number;
  structureAndAts: number;
  languageAndTypos: number;
}

export interface ScoreBand {
  id: 'draft' | 'mid' | 'solid' | 'ate';
  min: number;
  max: number;
  genz: string;
  plain: string;
}

export const SCORE_BANDS: ScoreBand[] = [
  { id: 'draft', min: 0, max: 39, genz: "It's giving draft", plain: 'Early draft' },
  { id: 'mid', min: 40, max: 59, genz: 'Mid, but fixable', plain: 'Needs targeted fixes' },
  { id: 'solid', min: 60, max: 79, genz: 'Lowkey solid', plain: 'Solid foundation' },
  { id: 'ate', min: 80, max: 100, genz: 'Ate, no crumbs', plain: 'Very strong draft' },
];

export interface CriterionScoreBreakdown {
  key: CriterionKey;
  rating: number;
  weight: number;
  weightedPoints: number;
}

/**
 * Calculates the 0-100 resume score strictly in deterministic code using
 * weighted 0-5 ratings: Impact 30, Relevance 25, Skills 20, Structure 15, Language 10.
 */
export function calculateWeightedScore(ratings: CriterionRatings): {
  totalScore: number;
  breakdown: Record<CriterionKey, CriterionScoreBreakdown>;
  band: ScoreBand;
} {
  const keys = Object.keys(CRITERION_WEIGHTS) as CriterionKey[];
  let sum = 0;

  const breakdown = {} as Record<CriterionKey, CriterionScoreBreakdown>;

  for (const key of keys) {
    const raw = ratings[key];
    const clampedRating = Math.max(0, Math.min(5, Math.round(raw)));
    const weight = CRITERION_WEIGHTS[key];
    const weightedPoints = Number(((clampedRating / 5) * weight).toFixed(2));
    sum += weightedPoints;
    breakdown[key] = {
      key,
      rating: clampedRating,
      weight,
      weightedPoints,
    };
  }

  const totalScore = Math.max(0, Math.min(100, Math.round(sum)));
  const band = getScoreBand(totalScore);

  return { totalScore, breakdown, band };
}

export function getScoreBand(score: number): ScoreBand {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  return (
    SCORE_BANDS.find((band) => clamped >= band.min && clamped <= band.max) ??
    SCORE_BANDS[0]
  );
}
