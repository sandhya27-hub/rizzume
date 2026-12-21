import { useEffect, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Flame,
  Lock,
  MessageSquareText,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { COPY, t, type VoiceMode } from '../copy';
import {
  BADGE_ORDER,
  computeCurrentStreak,
  getLevelInfo,
  type BadgeId,
  type RewardsState,
} from '../lib/rewards';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { ProgressBar } from './ui/ProgressBar';

interface RewardsPanelProps {
  mode: VoiceMode;
  state: RewardsState;
  onReset: () => void;
  onOpenShare?: () => void;
}

function getBadgeIcon(badgeId: BadgeId) {
  switch (badgeId) {
    case 'first_upload':
      return <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'fixed_three':
      return <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'score_up_10':
      return <TrendingUp className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'quiz_finished':
      return <MessageSquareText className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case 'three_day_streak':
      return <Flame className="h-4 w-4 shrink-0" aria-hidden="true" />;
  }
}

export function RewardsPanel({
  mode,
  state,
  onReset,
  onOpenShare,
}: RewardsPanelProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!confirmReset) return;
    requestAnimationFrame(() => cancelBtnRef.current?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setConfirmReset(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmReset]);

  const levelInfo = getLevelInfo(state.xp);
  const streak = computeCurrentStreak(state.activeDates);
  const levelTitle = mode === 'genz' ? levelInfo.titleGenz : levelInfo.titlePlain;
  const earnedCount = BADGE_ORDER.filter((id) => Boolean(state.badges[id])).length;

  return (
    <Card tone="paper" tape="top-left" shadow="md" className="space-y-5 pt-8">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-ink pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-cobalt" aria-hidden="true" />
            <h2 className="font-display text-2xl leading-tight text-ink">
              {t(COPY.rewards.heading, mode)}
            </h2>
          </div>
          <p className="text-xs font-medium text-ink-muted">
            {t(COPY.rewards.streakNote, mode)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="ink">
            {t(COPY.rewards.levelLabel, mode)} {levelInfo.level} · {levelTitle}
          </Badge>
          <Badge tone={streak >= 3 ? 'lime' : 'paper'} icon={<Flame className="h-3.5 w-3.5" />}>
            {streak} {t(COPY.rewards.streakLabel, mode)}
          </Badge>
        </div>
      </div>

      {/* XP Bar */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2 font-mono text-xs font-bold text-ink">
          <span className="tabular-nums text-sm">
            {state.xp} {t(COPY.rewards.xpLabel, mode)}
          </span>
          <span className="text-ink-muted tabular-nums">
            {levelInfo.nextLevelXp !== null
              ? `${levelInfo.nextLevelXp - state.xp} ${t(COPY.rewards.nextLevelLabel, mode)}`
              : t(COPY.rewards.maxLevelLabel, mode)}
          </span>
        </div>
        <ProgressBar value={levelInfo.progressPercent} max={100} tone="lime" height="md" />
      </div>

      {/* 5 Badges Grid */}
      <div className="space-y-2">
        <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink-muted">
          Badges ({earnedCount}/{BADGE_ORDER.length})
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {BADGE_ORDER.map((badgeId) => {
            const earned = Boolean(state.badges[badgeId]);
            const copy = COPY.rewards.badges[badgeId];
            return (
              <div
                key={badgeId}
                className={`flex flex-col justify-between gap-2 border-2 border-ink p-3 ${
                  earned
                    ? 'bg-lime text-ink shadow-[3px_3px_0px_#141414]'
                    : 'bg-paper text-ink-muted'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex h-7 w-7 items-center justify-center border-2 border-ink ${
                      earned ? 'bg-paper text-ink' : 'bg-paper-deep text-ink-muted'
                    }`}
                  >
                    {earned ? getBadgeIcon(badgeId) : <Lock className="h-3.5 w-3.5" aria-hidden="true" />}
                  </span>
                  {badgeId === 'fixed_three' && !earned ? (
                    <span className="font-mono text-[11px] font-bold tabular-nums">
                      {Math.min(3, state.checkedFixesCount)}/3
                    </span>
                  ) : null}
                </div>
                <div>
                  <p className={`font-display text-sm leading-tight ${earned ? 'text-ink' : 'text-ink-muted'}`}>
                    {t(copy.title, mode)}
                  </p>
                  <p className="mt-1 text-xs leading-snug text-ink-muted">
                    {t(copy.desc, mode)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer: local privacy note + share + Reset my data */}
      <div className="flex flex-col gap-3 border-t-2 border-dashed border-ink/35 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs font-medium text-ink-muted">
          {t(COPY.rewards.savedLocallyNote, mode)}
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenShare ? (
            <Button variant="cobalt" onClick={onOpenShare}>
              {t(COPY.shareCard.openBtn, mode)}
            </Button>
          ) : null}

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 border-2 border-ink bg-paper px-3 py-2 text-xs font-bold text-tomato transition-colors hover:bg-tomato hover:text-paper-surface"
            >
              <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t(COPY.rewards.resetBtn, mode)}</span>
            </button>
          ) : null}
        </div>
      </div>

      {confirmReset ? (
        <div
          role="alertdialog"
          aria-label={t(COPY.rewards.resetConfirmTitle, mode)}
          className="space-y-3 border-[3px] border-ink bg-tomato p-4 text-paper-surface shadow-[4px_4px_0px_#141414]"
        >
          <p className="text-sm font-bold leading-snug">
            {t(COPY.rewards.resetConfirmTitle, mode)}
          </p>
          <div className="flex flex-wrap gap-2.5">
            <Button
              variant="lime"
              onClick={() => {
                setConfirmReset(false);
                onReset();
              }}
            >
              {t(COPY.rewards.resetConfirmYes, mode)}
            </Button>
            <button
              ref={cancelBtnRef}
              type="button"
              onClick={() => setConfirmReset(false)}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center border-[3px] border-ink bg-paper-surface px-5 py-2.5 text-sm font-bold text-ink shadow-[4px_4px_0px_#141414] hover:bg-paper-deep focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
            >
              {t(COPY.rewards.resetConfirmCancel, mode)}
            </button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
