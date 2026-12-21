import { ArrowRight, Check, Clock, Copy, ShieldCheck } from 'lucide-react';
import { COPY, t, type VoiceMode } from '../../copy';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { HandUnderline } from '../ui/HandUnderline';
import { Sticker } from '../ui/Sticker';
import { ScoreCounter } from '../ui/ScoreCounter';

interface DirectionAProps {
  mode: VoiceMode;
  compact?: boolean;
  onStart: () => void;
  onCopyFix: () => void;
}

export function DirectionA({
  mode,
  compact = false,
  onStart,
  onCopyFix,
}: DirectionAProps) {
  const headlineParts =
    mode === 'genz'
      ? { lead: 'Your resume gets roasted.', highlight: 'Then fixed.' }
      : { lead: 'Honest resume feedback.', highlight: 'Ready-to-use fixes.' };

  return (
    <section
      aria-label="Direction A: Proof Sheet"
      className={`border-[3px] border-ink bg-paper p-5 shadow-[6px_6px_0px_#141414] sm:p-8 ${
        compact ? '' : 'lg:p-10'
      }`}
    >
      <div
        className={`grid items-start gap-8 ${
          compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12 lg:gap-10'
        }`}
      >
        {/* Left editorial column */}
        <div className={compact ? '' : 'lg:col-span-6'}>
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink-muted">
            {t(COPY.directionA.kicker, mode)}
          </p>

          <h2
            className={`mt-3 text-balance font-display leading-[0.98] text-ink ${
              compact ? 'text-[2.1rem] sm:text-4xl' : 'text-[2.25rem] sm:text-5xl lg:text-[3.5rem]'
            }`}
          >
            {headlineParts.lead}{' '}
            <HandUnderline accent="cobalt" thickness={7}>
              {headlineParts.highlight}
            </HandUnderline>
          </h2>

          <p className="mt-5 max-w-md text-base leading-relaxed text-ink sm:text-lg">
            {t(COPY.directionA.subhead, mode)}
          </p>

          <div className="mt-6 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <Button
              variant="primary"
              size="lg"
              fullWidth={compact}
              onClick={onStart}
              className="sm:w-auto"
              icon={<ArrowRight className="h-5 w-5" />}
            >
              {t(COPY.directionA.cta, mode)}
            </Button>
          </div>

          <ul className="mt-6 flex flex-col gap-2 text-sm font-medium text-ink-muted sm:flex-row sm:flex-wrap sm:gap-x-5">
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 shrink-0 text-ink" aria-hidden="true" />
              <span>{t(COPY.directionA.trust1, mode)}</span>
            </li>
            <li className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-ink" aria-hidden="true" />
              <span>{t(COPY.directionA.trust2, mode)}</span>
            </li>
            <li className="flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0 text-ink" aria-hidden="true" />
              <span>{t(COPY.directionA.trust3, mode)}</span>
            </li>
          </ul>

          <details className="mt-4 max-w-md text-sm text-ink-muted">
            <summary className="inline-flex min-h-[44px] cursor-pointer items-center font-bold text-ink underline decoration-2 underline-offset-4 hover:text-cobalt">
              {t(COPY.directionA.privacyLink, mode)}
            </summary>
            <p className="pb-2 text-sm leading-relaxed text-ink-muted">
              {t(COPY.directionA.privacyDetail, mode)}
            </p>
          </details>
        </div>

        {/* Right / below asymmetric taped proof card */}
        <div className={`relative pt-10 pb-4 ${compact ? '' : 'lg:col-span-6 lg:pt-12'}`}>
          <div className="pointer-events-none absolute -top-2 right-1 z-20 sm:right-2">
            <Sticker id="noSignup" tilt={8} scale={0.68} delay={0.12} />
          </div>

          <Card tone="paper" tape="top-left" shadow="lg" className="relative z-10">
            <div className="flex items-center justify-between gap-3 border-b-2 border-ink pb-3 pr-14 sm:pr-16">
              <span className="font-mono text-xs font-bold uppercase tracking-wide text-ink-muted">
                {t(COPY.sampleResume.role, mode)}
              </span>
              <div className="text-right">
                <ScoreCounter target={74} className="text-2xl text-ink" />
              </div>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <p className="font-mono text-xs font-bold uppercase tracking-wide text-ink-muted">
                  {t(COPY.sampleResume.beforeLabel, mode)}
                </p>
                <p className="mt-1 text-base leading-snug text-ink-muted line-through decoration-tomato decoration-2">
                  {t(COPY.sampleResume.beforeText, mode)}
                </p>
              </div>

              <div className="border-t-2 border-dashed border-ink/35 pt-3">
                <p className="font-mono text-xs font-bold uppercase tracking-wide text-tomato">
                  {t(COPY.sampleResume.roastLabel, mode)}
                </p>
                <p className="mt-1 text-base font-bold leading-snug text-ink">
                  {t(COPY.sampleResume.roastText, mode)}
                </p>
              </div>

              <div className="border-2 border-ink bg-lime p-3.5 shadow-[3px_3px_0px_#141414]">
                <p className="font-mono text-xs font-bold uppercase tracking-wide text-ink">
                  {t(COPY.sampleResume.fixLabel, mode)}
                </p>
                <p className="mt-1 text-base font-medium leading-snug text-ink">
                  {t(COPY.sampleResume.fixText, mode)}
                </p>
                <button
                  type="button"
                  onClick={onCopyFix}
                  className="mt-3 inline-flex min-h-[44px] cursor-pointer items-center gap-2 border-2 border-ink bg-paper-surface px-3 py-2 text-xs font-bold text-ink shadow-[2px_2px_0px_#141414] transition-transform active:translate-x-[1px] active:translate-y-[1px]"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t(COPY.styleguide.buttons.secondary, mode)}</span>
                </button>
              </div>
            </div>
          </Card>

          <div className="pointer-events-none relative z-20 -mt-5 ml-3 inline-block">
            <Sticker id="freshCut" tilt={-5} scale={0.9} delay={0.22} />
          </div>
        </div>
      </div>

      <p className="mt-6 border-t-2 border-dashed border-ink/30 pt-3 font-mono text-xs text-ink-muted">
        {t(COPY.directionA.designNote, mode)}
      </p>
    </section>
  );
}
