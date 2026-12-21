import { ArrowRight, CheckSquare } from 'lucide-react';
import { COPY, t, type VoiceMode } from '../../copy';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { HandUnderline } from '../ui/HandUnderline';
import { Sticker } from '../ui/Sticker';
import { ProgressBar } from '../ui/ProgressBar';

interface DirectionBProps {
  mode: VoiceMode;
  compact?: boolean;
  onStart: () => void;
}

export function DirectionB({ mode, compact = false, onStart }: DirectionBProps) {
  return (
    <section
      aria-label="Direction B: Laptop Deck"
      className={`border-[3px] border-ink bg-paper-deep p-5 shadow-[6px_6px_0px_#141414] sm:p-8 ${
        compact ? '' : 'lg:p-10'
      }`}
    >
      {/* Top stamp band */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b-[3px] border-ink pb-3">
        <span className="font-mono text-xs font-bold uppercase tracking-wider text-ink">
          {t(COPY.directionB.kicker, mode)}
        </span>
        <span className="font-mono text-xs font-bold text-tomato">
          {t(COPY.directionB.stampLine, mode)}
        </span>
      </div>

      {/* Offset split: Ruled slip first on desktop right, stacked cleanly on mobile */}
      <div
        className={`grid items-stretch gap-7 ${
          compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12 lg:gap-8'
        }`}
      >
        {/* Main punch block */}
        <div className={`flex flex-col justify-between ${compact ? '' : 'lg:col-span-7'}`}>
          <div className="relative">
            <h2
              className={`text-balance font-display leading-[0.98] text-ink ${
                compact ? 'text-[2.05rem] sm:text-4xl' : 'text-[2.2rem] sm:text-5xl lg:text-[3.35rem]'
              }`}
            >
              {mode === 'genz' ? (
                <>
                  Stop sending{' '}
                  <span className="box-decoration-clone whitespace-nowrap bg-lime px-1.5 py-0.5 text-ink">
                    mid resumes
                  </span>{' '}
                  to good jobs.
                </>
              ) : (
                <>
                  Fix weak resume bullets{' '}
                  <HandUnderline accent="tomato" thickness={7}>
                    before you apply.
                  </HandUnderline>
                </>
              )}
            </h2>

            <p className="mt-5 max-w-lg text-base leading-relaxed text-ink sm:text-lg">
              {t(COPY.directionB.subhead, mode)}
            </p>
          </div>

          <div className="mt-7 space-y-5">
            <div className="flex flex-wrap items-center gap-4">
              <Button
                variant="cobalt"
                size="lg"
                fullWidth={compact}
                onClick={onStart}
                className="sm:w-auto"
                icon={<ArrowRight className="h-5 w-5" />}
              >
                {t(COPY.directionB.cta, mode)}
              </Button>
            </div>

            {/* Laptop-lid sticker cluster — fixed sizes, tilted cleanly, zero wobble */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Sticker id="age18" tilt={-6} scale={0.76} delay={0.08} />
              <Sticker id="receipts" tilt={3} scale={0.86} delay={0.16} />
              <Sticker id="zeroStored" tilt={-3} scale={0.82} delay={0.24} />
            </div>
          </div>
        </div>

        {/* Ruled notebook proof slip */}
        <div className={`relative pt-4 ${compact ? '' : 'lg:col-span-5 lg:pt-0'}`}>
          <Card tone="ruled" tape="top-center" shadow="md" className="h-full">
            <div className="flex items-center justify-between gap-2 pb-2">
              <span className="font-mono text-xs font-bold uppercase tracking-wide text-cobalt">
                {t(COPY.sampleResume.scoreLabel, mode)}
              </span>
              <span className="font-display text-xl tabular-nums text-ink">74/100</span>
            </div>
            <ProgressBar value={74} max={100} tone="tomato" height="sm" />

            <div className="mt-5 space-y-3">
              <p className="text-sm font-bold leading-snug text-tomato">
                {t(COPY.sampleResume.roastText, mode)}
              </p>
              <p className="border-2 border-ink bg-paper-surface p-3 text-sm leading-relaxed text-ink shadow-[3px_3px_0px_#141414]">
                {t(COPY.sampleResume.fixText, mode)}
              </p>
            </div>

            <div className="mt-5 border-t-2 border-ink pt-3">
              <p className="font-mono text-xs font-bold uppercase tracking-wide text-ink-muted">
                {t(COPY.directionB.stripTitle, mode)}
              </p>
              <ul className="mt-2.5 space-y-2 text-sm font-bold text-ink">
                <li className="flex items-center gap-2">
                  <CheckSquare className="h-4 w-4 shrink-0 text-cobalt" aria-hidden="true" />
                  <span>{t(COPY.directionB.strip1, mode)}</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckSquare className="h-4 w-4 shrink-0 text-cobalt" aria-hidden="true" />
                  <span>{t(COPY.directionB.strip2, mode)}</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckSquare className="h-4 w-4 shrink-0 text-cobalt" aria-hidden="true" />
                  <span>{t(COPY.directionB.strip3, mode)}</span>
                </li>
              </ul>
            </div>
          </Card>
        </div>
      </div>

      <p className="mt-6 border-t-2 border-dashed border-ink/30 pt-3 font-mono text-xs text-ink-muted">
        {t(COPY.directionB.designNote, mode)}
      </p>
    </section>
  );
}
