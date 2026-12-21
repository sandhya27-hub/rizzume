import { useEffect, useRef } from 'react';
import { Download, ShieldCheck, X } from 'lucide-react';
import { COPY, t, type VoiceMode } from '../copy';
import type { BadgeId } from '../lib/rewards';
import { renderShareCardToCanvas } from '../lib/shareCardCanvas';
import { Button } from './ui/Button';
import { Card } from './ui/Card';

interface ShareCardModalProps {
  open: boolean;
  mode: VoiceMode;
  bandId: 'draft' | 'mid' | 'solid' | 'ate';
  bandLabel: string;
  earnedBadges: BadgeId[];
  onClose: () => void;
  onDownloaded: () => void;
}

export function ShareCardModal({
  open,
  mode,
  bandId,
  bandLabel,
  earnedBadges,
  onClose,
  onDownloaded,
}: ShareCardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    const canvas = canvasRef.current;

    const draw = () => {
      renderShareCardToCanvas(canvas, {
        bandId,
        bandLabel,
        earnedBadges,
        mode,
      });
    };

    draw();
    if (document.fonts?.ready) {
      document.fonts.ready.then(draw).catch(() => {});
    }
  }, [open, bandId, bandLabel, earnedBadges, mode]);

  if (!open) return null;

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = 'rizzume-share-card.png';
    link.click();
    onDownloaded();
  };

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-card-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/75 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <Card
        tone="paper"
        shadow="lg"
        className="max-h-[92vh] w-full max-w-lg space-y-4 overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3 border-b-2 border-ink pb-3">
          <div>
            <h2
              id="share-card-modal-title"
              className="font-display text-2xl leading-tight text-ink"
            >
              {t(COPY.shareCard.title, mode)}
            </h2>
            <p className="mt-1 text-xs text-ink-muted sm:text-sm">
              {t(COPY.shareCard.subtitle, mode)}
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            aria-label={t(COPY.shareCard.closeBtn, mode)}
            onClick={onClose}
            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center border-2 border-ink bg-paper text-ink hover:bg-tomato hover:text-paper-surface"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center gap-2 border-2 border-ink bg-lime px-3 py-2 text-xs font-bold text-ink">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t(COPY.shareCard.privacyPill, mode)}</span>
        </div>

        <div className="flex justify-center border-2 border-ink bg-paper-deep p-3">
          <canvas
            ref={canvasRef}
            className="h-auto max-h-[50vh] w-auto max-w-full border-2 border-ink shadow-[4px_4px_0px_#141414]"
            aria-label={`Share card showing score band ${bandLabel} and ${earnedBadges.length} badges`}
          />
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            {t(COPY.shareCard.closeBtn, mode)}
          </Button>
          <Button
            variant="primary"
            onClick={handleDownload}
            icon={<Download className="h-4 w-4" />}
            iconPosition="left"
          >
            {t(COPY.shareCard.downloadBtn, mode)}
          </Button>
        </div>
      </Card>
    </div>
  );
}
