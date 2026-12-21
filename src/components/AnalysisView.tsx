import { Suspense, lazy, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Info,
  MessageSquareText,
  RotateCcw,
  Share2,
  TrendingDown,
  TrendingUp,
  Minus,
} from 'lucide-react';
import { COPY, t, type VoiceMode } from '../copy';
import { getEarnedBadgeIds, type RewardsState } from '../lib/rewards';
import { reactionForScoreBand, type ReactionSpec } from '../lib/reactions';
import { RewardsPanel } from './RewardsPanel';
import { SkillsToLevelUp } from './SkillsToLevelUp';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { Badge } from './ui/Badge';
import { HandUnderline } from './ui/HandUnderline';
import { ProgressBar } from './ui/ProgressBar';
import { ReactionSticker } from './ui/ReactionSticker';
import { ScoreCounter } from './ui/ScoreCounter';
import type { ToastTone } from './ui/Toast';

const ShareCardModal = lazy(() =>
  import('./ShareCardModal').then((mod) => ({ default: mod.ShareCardModal })),
);

export type CriterionKey =
  | 'impactAndNumbers'
  | 'relevanceToRole'
  | 'skillsEvidence'
  | 'structureAndAts'
  | 'languageAndTypos';

export interface AnalysisCriterion {
  key: CriterionKey;
  rating: number;
  weight: number;
  weightedPoints: number;
  evidenceQuote: string;
  reason: string;
}

export interface AnalysisFix {
  criterion: CriterionKey;
  estimatedGain: number;
  originalLine: string;
  rewrittenLine: string;
  roast: string;
  plainNote: string;
}

export interface AnalysisResponse {
  model: string;
  targetRole: string;
  score: number;
  band: {
    id: 'draft' | 'mid' | 'solid' | 'ate';
    min: number;
    max: number;
    genz: string;
    plain: string;
  };
  experienceLevel: string;
  detectedSkills: string[];
  criteria: AnalysisCriterion[];
  fixes: AnalysisFix[];
  containsInstructionLikeText: boolean;
}

export interface PreviousScoreSnapshot {
  score: number;
  bandId: 'draft' | 'mid' | 'solid' | 'ate';
  targetRole: string;
}

interface AnalysisViewProps {
  mode: VoiceMode;
  result: AnalysisResponse;
  previous: PreviousScoreSnapshot | null;
  rewards: RewardsState;
  activeReaction: ReactionSpec | null;
  onCheckFix: (fixId: string) => void;
  onResetRewards: () => void;
  onReupload: () => void;
  onStartInterview: () => void;
  onToast: (message: string, tone: ToastTone) => void;
}

function renderWithPlaceholdersHighlighted(line: string) {
  const parts = line.split(/(\[[^\]]+\])/g);
  return parts.map((part, idx) => {
    if (/^\[[^\]]+\]$/.test(part)) {
      return (
        <mark
          key={`${part}-${idx}`}
          className="bg-lime px-1 py-0.5 font-mono text-xs font-bold text-ink"
        >
          {part}
        </mark>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function getBandTone(id: AnalysisResponse['band']['id']): 'tomato' | 'lime' | 'cobalt' {
  if (id === 'ate') return 'lime';
  if (id === 'solid') return 'cobalt';
  return 'tomato';
}

function buildFixKey(criterion: CriterionKey, originalLine: string): string {
  const slug = originalLine.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48);
  return `${criterion}:${slug}`;
}

export function AnalysisView({
  mode,
  result,
  previous,
  rewards,
  activeReaction,
  onCheckFix,
  onResetRewards,
  onReupload,
  onStartInterview,
  onToast,
}: AnalysisViewProps) {
  const [shareOpen, setShareOpen] = useState(false);
  const delta = previous ? result.score - previous.score : null;
  const bandText = t(COPY.analyze.scoreBandLabels[result.band.id], mode);
  const bandTone = getBandTone(result.band.id);
  const earnedBadges = getEarnedBadgeIds(rewards);
  // Strictly ONE sticker reaction moment on the score reveal screen
  const displayedReaction = activeReaction ?? reactionForScoreBand(result.band.id);

  const handleCopy = (text: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    onToast(t(COPY.analyze.copiedToast, mode), 'lime');
  };

  return (
    <div className="space-y-8">
      {/* Before vs After Score Comparison Banner (only after a re-upload) */}
      {previous && delta !== null ? (
        <Card tone="lime" shadow="md" className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink">
              {t(COPY.analyze.compareTitle, mode)}
            </p>
            <div className="flex flex-wrap items-baseline gap-2.5 font-display text-3xl tabular-nums text-ink sm:text-4xl">
              <span className="text-ink-muted">{previous.score}</span>
              <ArrowRight className="inline h-6 w-6 shrink-0 self-center" aria-hidden="true" />
              <span>{result.score}</span>
              <span className="font-mono text-sm font-bold text-ink">/100</span>
            </div>
          </div>

          <Badge
            tone={delta > 0 ? 'ink' : delta < 0 ? 'tomato' : 'paper'}
            icon={
              delta > 0 ? (
                <TrendingUp className="h-3.5 w-3.5" />
              ) : delta < 0 ? (
                <TrendingDown className="h-3.5 w-3.5" />
              ) : (
                <Minus className="h-3.5 w-3.5" />
              )
            }
          >
            {delta > 0
              ? `+${delta} ${t(COPY.analyze.compareUp, mode)}`
              : delta < 0
                ? `${delta} ${t(COPY.analyze.compareDown, mode)}`
                : t(COPY.analyze.compareSame, mode)}
          </Badge>
        </Card>
      ) : null}

      {/* Score Reveal Hero Block */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        <Card
          tone="paper"
          tape="top-left"
          shadow="lg"
          className="relative flex flex-col justify-between gap-5 lg:col-span-7"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink-muted">
                {result.targetRole} · {result.experienceLevel}
              </p>
              <div className="mt-3">
                <ScoreCounter target={result.score} className="text-6xl text-ink sm:text-7xl" />
              </div>
              <h2 className="mt-3 font-display text-2xl leading-tight text-ink sm:text-3xl">
                <HandUnderline accent={bandTone} thickness={7}>
                  {bandText}
                </HandUnderline>
              </h2>
            </div>

            <div className="mt-1 sm:mt-0">
              <ReactionSticker reaction={displayedReaction} mode={mode} />
            </div>
          </div>

          <ProgressBar
            value={result.score}
            max={100}
            tone={bandTone}
            height="lg"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-dashed border-ink/35 pt-4">
            <div className="flex items-start gap-2 text-xs font-medium text-ink-muted">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-cobalt" aria-hidden="true" />
              <p>{t(COPY.analyze.disclaimer, mode)}</p>
            </div>
          </div>
        </Card>

        {/* Detected Skills + Re-upload Action */}
        <Card tone="ruled" tape="top-center" shadow="md" className="flex flex-col justify-between gap-5 lg:col-span-5">
          <div>
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-cobalt">
              {t(COPY.analyze.skillsLabel, mode)}
            </p>
            {result.detectedSkills.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {result.detectedSkills.map((skill) => (
                  <Badge key={skill} tone="paper">
                    {skill}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-ink-muted">{t(COPY.analyze.noSkills, mode)}</p>
            )}
          </div>

          <div className="space-y-2.5 border-t-2 border-ink pt-4">
            <Button
              variant="cobalt"
              fullWidth
              onClick={onStartInterview}
              icon={<MessageSquareText className="h-4 w-4" />}
              iconPosition="left"
            >
              {t(COPY.interview.startCta, mode)}
            </Button>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
              <Button
                variant="secondary"
                fullWidth
                onClick={onReupload}
                icon={<RotateCcw className="h-4 w-4" />}
                iconPosition="left"
              >
                {t(COPY.analyze.reuploadBtn, mode)}
              </Button>
              <Button
                variant="lime"
                fullWidth
                onClick={() => setShareOpen(true)}
                icon={<Share2 className="h-4 w-4" />}
                iconPosition="left"
              >
                {t(COPY.shareCard.openBtn, mode)}
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {/* 5 Weighted Criteria Breakdown with Quoted Evidence */}
      <section aria-labelledby="criteria-heading" className="space-y-4">
        <h2 id="criteria-heading" className="font-display text-2xl text-ink sm:text-3xl">
          {t(COPY.analyze.criteriaHeading, mode)}
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {result.criteria.map((item) => {
            const label = t(COPY.analyze.criteriaNames[item.key], mode);
            const barTone =
              item.rating >= 4 ? 'lime' : item.rating >= 3 ? 'cobalt' : 'tomato';

            return (
              <Card key={item.key} tone="paper" shadow="sm" className="space-y-3">
                <div className="flex items-baseline justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg leading-tight text-ink">{label}</h3>
                    <p className="font-mono text-xs text-ink-muted">
                      Weight: {item.weight}%
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <span className="text-lg font-bold text-ink">{item.rating}/5</span>
                    <span className="block text-xs text-ink-muted">
                      {Math.round(item.weightedPoints)}/{item.weight} pts
                    </span>
                  </div>
                </div>

                <ProgressBar value={item.rating} max={5} tone={barTone} height="sm" />

                <p className="text-sm leading-snug text-ink">{item.reason}</p>

                <div className="border-t-2 border-dashed border-ink/25 pt-2.5">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-wide text-ink-muted">
                    {t(COPY.analyze.evidenceLabel, mode)}
                  </p>
                  <p className="mt-1 text-sm italic leading-snug text-ink-muted">
                    &ldquo;{item.evidenceQuote}&rdquo;
                  </p>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Top 5 Fixes Ordered by Score Gain */}
      <section aria-labelledby="fixes-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="fixes-heading" className="font-display text-2xl text-ink sm:text-3xl">
              {t(COPY.analyze.fixesHeading, mode)}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {t(COPY.analyze.placeholderNote, mode)}
            </p>
          </div>
        </div>

        <div className="space-y-5">
          {result.fixes.map((fix, index) => (
            <Card key={`${fix.criterion}-${index}`} tone="paper" shadow="md" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-ink pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-8 w-8 items-center justify-center border-2 border-ink bg-ink font-mono text-sm font-bold text-paper-surface">
                    {index + 1}
                  </span>
                  <span className="font-mono text-xs font-bold uppercase tracking-wide text-ink">
                    {t(COPY.analyze.criteriaNames[fix.criterion], mode)}
                  </span>
                </div>
                <Badge tone="cobalt">
                  +{fix.estimatedGain} {t(COPY.analyze.gainSuffix, mode)}
                </Badge>
              </div>

              <div>
                <p className="font-mono text-xs font-bold uppercase tracking-wide text-ink-muted">
                  {t(COPY.analyze.originalLabel, mode)}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink-muted line-through decoration-tomato decoration-2">
                  {fix.originalLine}
                </p>
              </div>

              <div>
                <p className="font-mono text-xs font-bold uppercase tracking-wide text-tomato">
                  {t(COPY.analyze.roastLabel, mode)}
                </p>
                <p className="mt-1 text-base font-bold leading-snug text-ink">
                  {mode === 'genz' ? fix.roast : fix.plainNote}
                </p>
              </div>

              <div className="border-2 border-ink bg-paper-deep p-4">
                <p className="font-mono text-xs font-bold uppercase tracking-wide text-ink">
                  {t(COPY.analyze.rewriteLabel, mode)}
                </p>
                <p className="mt-1.5 text-base font-medium leading-relaxed text-ink">
                  {renderWithPlaceholdersHighlighted(fix.rewrittenLine)}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2.5">
                  <Button
                    variant="secondary"
                    onClick={() => handleCopy(fix.rewrittenLine)}
                    icon={<Copy className="h-4 w-4" />}
                    iconPosition="left"
                  >
                    {t(COPY.analyze.copyRewrite, mode)}
                  </Button>
                  {(() => {
                    const fixKey = buildFixKey(fix.criterion, fix.originalLine);
                    const isFixed = rewards.checkedFixIds.includes(fixKey);
                    return (
                      <button
                        type="button"
                        aria-pressed={isFixed}
                        onClick={() => onCheckFix(fixKey)}
                        className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 border-2 border-ink px-3.5 py-2 text-xs font-bold transition-colors sm:text-sm ${
                          isFixed
                            ? 'bg-lime text-ink shadow-[2px_2px_0px_#141414]'
                            : 'bg-paper text-ink hover:bg-lime/40'
                        }`}
                      >
                        <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          {isFixed
                            ? t(COPY.rewards.fixDoneLabel, mode)
                            : t(COPY.rewards.markFixDone, mode)}
                        </span>
                      </button>
                    );
                  })()}
                </div>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Rewards: XP, Level, Streak, 5 Badges & Reset My Data */}
      <RewardsPanel
        mode={mode}
        state={rewards}
        onReset={onResetRewards}
        onOpenShare={() => setShareOpen(true)}
      />

      {/* Skills to Level Up (sourced strictly from data/skills.json) */}
      <SkillsToLevelUp mode={mode} targetRole={result.targetRole} />

      <div className="flex flex-wrap items-center justify-between gap-4 border-t-[3px] border-ink pt-6">
        <p className="text-xs font-medium text-ink-muted">
          {t(COPY.analyze.disclaimer, mode)}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            size="lg"
            onClick={() => setShareOpen(true)}
            icon={<Share2 className="h-5 w-5" />}
            iconPosition="left"
          >
            {t(COPY.shareCard.openBtn, mode)}
          </Button>
          <Button
            variant="secondary"
            size="lg"
            onClick={onReupload}
            icon={<RotateCcw className="h-5 w-5" />}
            iconPosition="left"
          >
            {t(COPY.analyze.reuploadBtn, mode)}
          </Button>
          <Button
            variant="cobalt"
            size="lg"
            onClick={onStartInterview}
            icon={<MessageSquareText className="h-5 w-5" />}
            iconPosition="left"
          >
            {t(COPY.interview.startCta, mode)}
          </Button>
        </div>
      </div>

      {shareOpen ? (
        <Suspense fallback={null}>
          <ShareCardModal
            open={shareOpen}
            mode={mode}
            bandId={result.band.id}
            bandLabel={bandText}
            earnedBadges={earnedBadges}
            onClose={() => setShareOpen(false)}
            onDownloaded={() => onToast(t(COPY.shareCard.downloadedToast, mode), 'lime')}
          />
        </Suspense>
      ) : null}
    </div>
  );
}
