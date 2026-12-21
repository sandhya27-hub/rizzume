import { useEffect } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastTone = 'lime' | 'tomato' | 'cobalt';

export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastProps {
  toast: ToastItem | null;
  onDismiss: () => void;
  durationMs?: number;
}

const TONE_STYLES: Record<ToastTone, { bg: string; text: string; icon: typeof CheckCircle2 }> = {
  lime: { bg: 'bg-lime', text: 'text-ink', icon: CheckCircle2 },
  tomato: { bg: 'bg-tomato', text: 'text-paper-surface', icon: AlertCircle },
  cobalt: { bg: 'bg-cobalt', text: 'text-paper-surface', icon: Info },
};

export function Toast({ toast, onDismiss, durationMs = 3600 }: ToastProps) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss, durationMs]);

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4"
    >
      <AnimatePresence mode="wait">
        {toast ? (
          <m.div
            key={toast.id}
            role="status"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className={`pointer-events-auto flex w-full max-w-sm items-center justify-between gap-3 border-[3px] border-ink px-4 py-3 shadow-[5px_5px_0px_#141414] ${TONE_STYLES[toast.tone].bg} ${TONE_STYLES[toast.tone].text}`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              {(() => {
                const Icon = TONE_STYLES[toast.tone].icon;
                return <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />;
              })()}
              <p className="text-sm font-bold leading-snug">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notification"
              className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center border-2 border-current/25 transition-opacity hover:opacity-80"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </m.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
