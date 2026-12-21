import { m } from 'motion/react';

export type ProgressTone = 'tomato' | 'lime' | 'cobalt' | 'ink';

interface ProgressBarProps {
  value: number;
  max?: number;
  tone?: ProgressTone;
  label?: string;
  showValue?: boolean;
  height?: 'sm' | 'md' | 'lg';
  className?: string;
}

const FILL_CLASSES: Record<ProgressTone, string> = {
  tomato: 'bg-tomato',
  lime: 'bg-lime',
  cobalt: 'bg-cobalt',
  ink: 'bg-ink',
};

const HEIGHT_CLASSES = {
  sm: 'h-3',
  md: 'h-4',
  lg: 'h-5',
};

export function ProgressBar({
  value,
  max = 100,
  tone = 'cobalt',
  label,
  showValue = false,
  height = 'md',
  className = '',
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 100;
  const clamped = Math.max(0, Math.min(value, safeMax));
  const ratio = clamped / safeMax;

  return (
    <div className={`w-full ${className}`}>
      {label || showValue ? (
        <div className="mb-1.5 flex items-baseline justify-between gap-3">
          {label ? <span className="text-sm font-bold text-ink">{label}</span> : <span />}
          {showValue ? (
            <span className="font-mono text-sm font-bold tabular-nums text-ink">
              {Math.round(clamped)}/{safeMax}
            </span>
          ) : null}
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={Math.round(clamped)}
        aria-label={label ?? 'Progress'}
        className={`relative w-full overflow-hidden border-[3px] border-ink bg-paper-surface shadow-[3px_3px_0px_#141414] ${HEIGHT_CLASSES[height]}`}
      >
        <m.div
          initial={false}
          animate={{ scaleX: ratio }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className={`h-full w-full origin-left ${FILL_CLASSES[tone]}`}
        />
      </div>
    </div>
  );
}
