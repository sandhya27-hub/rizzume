import { useState } from 'react';
import { Layers } from 'lucide-react';
import { COPY, t, type VoiceMode } from '../copy';
import { handleTablistKeyDown } from '../lib/keyboardNav';
import { DirectionA } from '../components/landing/DirectionA';
import { DirectionB } from '../components/landing/DirectionB';
import { Button } from '../components/ui/Button';
import type { ToastTone } from '../components/ui/Toast';

type ViewChoice = 'a' | 'b' | 'both';

interface LandingDirectionsPageProps {
  mode: VoiceMode;
  onNavigateStyleguide: () => void;
  onStartReview: () => void;
  onToast: (message: string, tone: ToastTone) => void;
}

export function LandingDirectionsPage({
  mode,
  onNavigateStyleguide,
  onStartReview,
  onToast,
}: LandingDirectionsPageProps) {
  const [choice, setChoice] = useState<ViewChoice>('both');

  const handleCopyFix = () => {
    const rewrite = t(COPY.sampleResume.fixText, mode).replace(/^"|"$/g, '');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(rewrite).catch(() => {});
    }
    onToast(t(COPY.toasts.sampleCopy, mode), 'lime');
  };

  const handleStartPreview = () => {
    onStartReview();
  };

  const tabs: Array<{ id: ViewChoice; label: string }> = [
    { id: 'a', label: t(COPY.directionBar.optionA, mode) },
    { id: 'b', label: t(COPY.directionBar.optionB, mode) },
    { id: 'both', label: t(COPY.directionBar.sideBySide, mode) },
  ];

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 pt-6 pb-20 sm:px-6 sm:pt-8">
      {/* Compact review bar for picking A vs B */}
      <div className="mb-8 flex flex-col justify-between gap-4 border-b-[3px] border-ink pb-5 md:flex-row md:items-end">
        <div>
          <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink-muted">
            {t(COPY.directionBar.label, mode)}
          </p>
          <p className="mt-1 text-base font-bold text-ink">
            {t(COPY.directionBar.previewNote, mode)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap">
          <div
            role="tablist"
            aria-label={t(COPY.directionBar.label, mode)}
            onKeyDown={(e) =>
              handleTablistKeyDown(e, ['a', 'b', 'both'] as const, choice, setChoice)
            }
            className="flex flex-wrap items-center gap-2 lg:flex-nowrap"
          >
            {tabs.map((tab) => {
              const active = choice === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setChoice(tab.id)}
                  className={`min-h-[44px] cursor-pointer whitespace-nowrap border-2 border-ink px-3.5 py-2 text-xs font-bold transition-colors sm:text-sm ${
                    active
                      ? 'bg-ink text-paper-surface shadow-[2px_2px_0px_#CC2C1E]'
                      : 'bg-paper-surface text-ink hover:bg-lime'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <Button
            variant="secondary"
            onClick={onNavigateStyleguide}
            icon={<Layers className="h-4 w-4" />}
            iconPosition="left"
          >
            {t(COPY.directionBar.openStyleguide, mode)}
          </Button>
        </div>
      </div>

      {/* Render selected direction(s) */}
      {choice === 'a' ? (
        <DirectionA
          mode={mode}
          onStart={handleStartPreview}
          onCopyFix={handleCopyFix}
        />
      ) : null}

      {choice === 'b' ? (
        <DirectionB mode={mode} onStart={handleStartPreview} />
      ) : null}

      {choice === 'both' ? (
        <div className="grid grid-cols-1 gap-10 xl:grid-cols-2 xl:items-start xl:gap-8">
          <div className="space-y-2">
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink-muted">
              A · Cut-Paste Proof Sheet
            </p>
            <DirectionA
              mode={mode}
              compact
              onStart={handleStartPreview}
              onCopyFix={handleCopyFix}
            />
          </div>
          <div className="space-y-2">
            <p className="font-mono text-xs font-bold uppercase tracking-wider text-ink-muted">
              B · Laptop Deck Issue
            </p>
            <DirectionB mode={mode} compact onStart={handleStartPreview} />
          </div>
        </div>
      ) : null}
    </main>
  );
}
