import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Copy,
  RefreshCw,
  ShieldCheck,
  Target,
} from 'lucide-react';
import { COPY, t, type VoiceMode } from '../copy';
import { COLOR_SWATCHES, getContrastRatio, passesWcagAA } from '../lib/contrast';
import { STICKER_SPECS, type StickerId } from '../lib/stickers';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { HandUnderline } from '../components/ui/HandUnderline';
import { Sticker } from '../components/ui/Sticker';
import { ProgressBar } from '../components/ui/ProgressBar';
import { ScoreCounter } from '../components/ui/ScoreCounter';
import { FlickCardDeck, type FlickCardItem } from '../components/ui/FlickCard';
import type { ToastTone } from '../components/ui/Toast';

interface StyleguidePageProps {
  mode: VoiceMode;
  onBack: () => void;
  onToast: (message: string, tone: ToastTone) => void;
}

export function StyleguidePage({ mode, onBack, onToast }: StyleguidePageProps) {
  const [slapKey, setSlapKey] = useState(0);
  const [scoreKey, setScoreKey] = useState(0);
  const [progressStep, setProgressStep] = useState(2);
  const [deckIndex, setDeckIndex] = useState(0);

  const deckCards: FlickCardItem[] = [
    {
      id: 'fix-1',
      title: t(COPY.styleguide.deck.card1Title, mode),
      body: t(COPY.styleguide.deck.card1Body, mode),
      tone: 'paper',
    },
    {
      id: 'fix-2',
      title: t(COPY.styleguide.deck.card2Title, mode),
      body: t(COPY.styleguide.deck.card2Body, mode),
      tone: 'lime',
    },
    {
      id: 'fix-3',
      title: t(COPY.styleguide.deck.card3Title, mode),
      body: t(COPY.styleguide.deck.card3Body, mode),
      tone: 'ruled',
    },
  ];

  const stickerIds = Object.keys(STICKER_SPECS) as StickerId[];
  const progressValue = (progressStep / 4) * 100;

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 sm:pt-10">
      {/* Asymmetric Zine Masthead */}
      <div className="mb-12 grid grid-cols-1 items-end gap-6 border-b-[3px] border-ink pb-8 md:grid-cols-12">
        <div className="md:col-span-8">
          <button
            type="button"
            onClick={onBack}
            className="mb-4 inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-sm font-bold text-ink underline decoration-2 underline-offset-4 hover:text-cobalt"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{t(COPY.styleguide.backToLanding, mode)}</span>
          </button>
          <h1 className="text-balance font-display text-4xl leading-[0.96] text-ink sm:text-6xl">
            <HandUnderline accent="lime" thickness={9}>
              {t(COPY.styleguide.title, mode)}
            </HandUnderline>
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-muted sm:text-lg">
            {t(COPY.styleguide.subtitle, mode)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 md:col-span-4 md:justify-end">
          <Sticker id="roastSafe" tilt={-5} scale={0.9} key={`hero-${slapKey}`} />
        </div>
      </div>

      <div className="space-y-16">
        {/* 1. Palette & WCAG AA Contrast */}
        <section aria-labelledby="sg-colors">
          <h2 id="sg-colors" className="font-display text-2xl text-ink sm:text-3xl">
            01. {t(COPY.styleguide.sections.colors, mode)}
          </h2>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {COLOR_SWATCHES.map((swatch) => {
              const ratio = getContrastRatio(swatch.hex, swatch.onTextHex);
              const aaOk = passesWcagAA(ratio);
              return (
                <div
                  key={swatch.token}
                  className="flex flex-col overflow-hidden border-[3px] border-ink bg-paper-surface shadow-[4px_4px_0px_#141414]"
                >
                  <div
                    style={{ backgroundColor: swatch.hex, color: swatch.onTextHex }}
                    className="flex h-24 flex-col justify-between border-b-[3px] border-ink p-3"
                  >
                    <span className="font-mono text-xs font-bold">{swatch.hex}</span>
                    <span className="font-mono text-xs font-bold tabular-nums">
                      {ratio}:1 · {aaOk ? 'AA PASS' : 'LARGE'}
                    </span>
                  </div>
                  <div className="p-3.5">
                    <p className="font-display text-base text-ink">{swatch.name}</p>
                    <p className="mt-0.5 font-mono text-xs text-ink-muted">{swatch.token}</p>
                    <p className="mt-1.5 text-sm leading-snug text-ink-muted">{swatch.role}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 2. Typography */}
        <section aria-labelledby="sg-type" className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 id="sg-type" className="font-display text-2xl text-ink sm:text-3xl">
              02. {t(COPY.styleguide.sections.type, mode)}
            </h2>
            <p className="mt-3 text-base leading-relaxed text-ink-muted">
              Archivo Black brings the photocopied headline punch. DM Sans stays straight and easy to scan on 360px phones. IBM Plex Mono handles tabular numbers and labels.
            </p>
          </div>
          <Card tone="paper" tape="top-left" shadow="md" className="space-y-5 lg:col-span-7">
            <div className="border-b-2 border-ink/20 pb-4">
              <p className="font-mono text-xs font-bold text-ink-muted">Display · Archivo Black</p>
              <p className="mt-1 font-display text-3xl leading-[0.98] text-ink sm:text-4xl">
                Cut the filler. Keep the receipts.
              </p>
            </div>
            <div className="border-b-2 border-ink/20 pb-4">
              <p className="font-mono text-xs font-bold text-ink-muted">Body · DM Sans (16px straight)</p>
              <p className="mt-1 text-base leading-relaxed text-ink">
                Every roast is paired with a concrete rewrite so you leave with stronger bullets, clearer numbers, and interview reps tailored to your actual skills.
              </p>
            </div>
            <div>
              <p className="font-mono text-xs font-bold text-ink-muted">Numbers · IBM Plex Mono (tabular-nums)</p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-ink">
                74/100 · 04/05 · 00:48s
              </p>
            </div>
          </Card>
        </section>

        {/* 3. Buttons */}
        <section aria-labelledby="sg-buttons">
          <h2 id="sg-buttons" className="font-display text-2xl text-ink sm:text-3xl">
            03. {t(COPY.styleguide.sections.buttons, mode)}
          </h2>
          <div className="mt-5 flex flex-wrap items-center gap-4 border-[3px] border-ink bg-paper-surface p-6 shadow-[5px_5px_0px_#141414]">
            <Button variant="primary" size="lg" icon={<ArrowRight className="h-5 w-5" />}>
              {t(COPY.styleguide.buttons.primary, mode)}
            </Button>
            <Button variant="lime" icon={<Check className="h-4 w-4" />} iconPosition="left">
              {t(COPY.styleguide.buttons.lime, mode)}
            </Button>
            <Button variant="cobalt" icon={<Target className="h-4 w-4" />} iconPosition="left">
              {t(COPY.styleguide.buttons.cobalt, mode)}
            </Button>
            <Button variant="secondary" icon={<Copy className="h-4 w-4" />} iconPosition="left">
              {t(COPY.styleguide.buttons.secondary, mode)}
            </Button>
            <Button variant="ghost">{t(COPY.styleguide.buttons.ghost, mode)}</Button>
            <Button variant="primary" disabled>
              {t(COPY.styleguide.buttons.disabled, mode)}
            </Button>
          </div>
        </section>

        {/* 4. Cards, Tape & Underlines */}
        <section aria-labelledby="sg-cards">
          <h2 id="sg-cards" className="font-display text-2xl text-ink sm:text-3xl">
            04. {t(COPY.styleguide.sections.cards, mode)}
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-3">
            <Card tone="paper" tape="top-center" shadow="md">
              <h3 className="font-display text-xl text-ink">
                <HandUnderline accent="cobalt">Paper sheet</HandUnderline>
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-ink">
                Thick ink border, hard offset shadow, top-center tape strip, and straight body copy.
              </p>
            </Card>
            <Card tone="ruled" tape="corners" shadow="md">
              <h3 className="font-display text-xl text-ink">
                <HandUnderline accent="tomato">Ruled slip</HandUnderline>
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-ink">
                Used for before/after bullet rewrites and quick notes taped on the corners.
              </p>
            </Card>
            <Card tone="lime" tape="top-left" shadow="md">
              <h3 className="font-display text-xl text-ink">
                <HandUnderline accent="ink">Lime highlight</HandUnderline>
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-ink">
                Reserved for concrete fixes, earned badges, and positive confirmation moments.
              </p>
            </Card>
          </div>
        </section>

        {/* 5. Swappable Placeholder Stickers */}
        <section aria-labelledby="sg-stickers">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="sg-stickers" className="font-display text-2xl text-ink sm:text-3xl">
                05. {t(COPY.styleguide.sections.stickers, mode)}
              </h2>
              <p className="mt-1.5 text-sm text-ink-muted">
                {t(COPY.styleguide.sections.stickersHint, mode)}
              </p>
            </div>
            <Button
              variant="secondary"
              onClick={() => setSlapKey((k) => k + 1)}
              icon={<RefreshCw className="h-4 w-4" />}
              iconPosition="left"
            >
              {t(COPY.styleguide.motion.replaySlap, mode)}
            </Button>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {stickerIds.map((id, idx) => {
              const spec = STICKER_SPECS[id];
              const tilt = idx % 2 === 0 ? -4 : 4;
              return (
                <div
                  key={id}
                  className="flex flex-col justify-between border-[3px] border-ink bg-paper-surface p-5 shadow-[4px_4px_0px_#141414]"
                >
                  <div className="flex min-h-[124px] items-center justify-center bg-paper p-3">
                    <Sticker
                      key={`${id}-${slapKey}`}
                      id={id}
                      tilt={tilt}
                      delay={idx * 0.06}
                    />
                  </div>
                  <div className="mt-4 border-t-2 border-ink/20 pt-3">
                    <p className="font-mono text-xs font-bold text-ink">{spec.src}</p>
                    <p className="mt-0.5 font-mono text-xs text-cobalt">
                      Fixed: {spec.width}×{spec.height}px
                    </p>
                    <p className="mt-1 text-xs text-ink-muted">{spec.note}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 6. Progress Bar & Score Counter */}
        <section aria-labelledby="sg-progress" className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <h2 id="sg-progress" className="font-display text-2xl text-ink sm:text-3xl">
              06. {t(COPY.styleguide.sections.progress, mode)}
            </h2>
            <Card tone="paper" shadow="md" className="space-y-5">
              <ProgressBar
                value={progressValue}
                max={100}
                tone="cobalt"
                label={`Step ${progressStep} of 4`}
                showValue
              />
              <ProgressBar value={82} max={100} tone="lime" label="Clarity" showValue height="sm" />
              <ProgressBar value={56} max={100} tone="tomato" label="Impact & Numbers" showValue height="sm" />
              <Button
                variant="secondary"
                onClick={() => setProgressStep((s) => (s >= 4 ? 1 : s + 1))}
              >
                {t(COPY.styleguide.motion.progressStep, mode)}
              </Button>
            </Card>
          </div>

          <div className="flex flex-col justify-end lg:col-span-5">
            <Card tone="paper" shadow="lg" tape="top-left" className="flex flex-col items-start gap-4">
              <p className="font-mono text-xs font-bold uppercase tracking-wide text-ink-muted">
                {t(COPY.sampleResume.scoreLabel, mode)}
              </p>
              <ScoreCounter
                target={74}
                replayKey={scoreKey}
                className="text-6xl text-ink sm:text-7xl"
              />
              <Button
                variant="lime"
                onClick={() => setScoreKey((k) => k + 1)}
                icon={<RefreshCw className="h-4 w-4" />}
                iconPosition="left"
              >
                {t(COPY.styleguide.motion.replayScore, mode)}
              </Button>
            </Card>
          </div>
        </section>

        {/* 7. Badges */}
        <section aria-labelledby="sg-badges">
          <h2 id="sg-badges" className="font-display text-2xl text-ink sm:text-3xl">
            07. {t(COPY.styleguide.sections.badges, mode)}
          </h2>
          <div className="mt-5 flex flex-wrap items-center gap-3 border-[3px] border-ink bg-paper-surface p-6 shadow-[4px_4px_0px_#141414]">
            <Badge tone="lime" icon={<Award className="h-3.5 w-3.5" />}>
              {t(COPY.styleguide.badges.receipts, mode)}
            </Badge>
            <Badge tone="cobalt" icon={<Target className="h-3.5 w-3.5" />}>
              {t(COPY.styleguide.badges.warmed, mode)}
            </Badge>
            <Badge tone="tomato" icon={<Check className="h-3.5 w-3.5" />}>
              {t(COPY.styleguide.badges.survived, mode)}
            </Badge>
            <Badge tone="paper" icon={<ShieldCheck className="h-3.5 w-3.5" />}>
              {t(COPY.styleguide.badges.privacy, mode)}
            </Badge>
            <Badge tone="ink">18+</Badge>
          </div>
        </section>

        {/* 8. Motion Deck & Toast Demos */}
        <section aria-labelledby="sg-motion" className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 id="sg-motion" className="font-display text-2xl text-ink sm:text-3xl">
              08. {t(COPY.styleguide.sections.motion, mode)}
            </h2>
            <p className="mt-2 mb-5 text-sm text-ink-muted">
              {t(COPY.styleguide.motion.reducedNote, mode)}
            </p>
            <FlickCardDeck
              cards={deckCards}
              currentIndex={deckIndex}
              emptyText={t(COPY.styleguide.deck.deckEmpty, mode)}
              flickLabel={t(COPY.styleguide.motion.flickAction, mode)}
              resetLabel={t(COPY.styleguide.motion.resetDeck, mode)}
              onFlick={() => setDeckIndex((i) => Math.min(i + 1, deckCards.length))}
              onReset={() => {
                setDeckIndex(0);
                onToast(t(COPY.toasts.flickReset, mode), 'cobalt');
              }}
            />
          </div>

          <div className="lg:col-span-5">
            <h2 className="font-display text-2xl text-ink sm:text-3xl">
              09. {t(COPY.styleguide.sections.toast, mode)}
            </h2>
            <Card tone="paper" shadow="md" className="mt-5 flex flex-col gap-3">
              <Button
                variant="lime"
                fullWidth
                onClick={() => onToast(t(COPY.toasts.sampleCopy, mode), 'lime')}
              >
                {t(COPY.styleguide.motion.triggerToastLime, mode)}
              </Button>
              <Button
                variant="primary"
                fullWidth
                onClick={() => onToast(t(COPY.toasts.motionNote, mode), 'tomato')}
              >
                {t(COPY.styleguide.motion.triggerToastTomato, mode)}
              </Button>
              <Button
                variant="cobalt"
                fullWidth
                onClick={() => onToast(t(COPY.toasts.ctaPreview, mode), 'cobalt')}
              >
                {t(COPY.styleguide.motion.triggerToastCobalt, mode)}
              </Button>
            </Card>
          </div>
        </section>
      </div>
    </main>
  );
}
