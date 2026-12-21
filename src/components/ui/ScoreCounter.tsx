import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';

interface ScoreCounterProps {
  target: number;
  max?: number;
  durationMs?: number;
  replayKey?: number;
  className?: string;
}

function readPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function ScoreCounter({
  target,
  max = 100,
  durationMs = 700,
  replayKey = 0,
  className = '',
}: ScoreCounterProps) {
  const hookReduced = useReducedMotion();
  const prefersReduced = Boolean(hookReduced) || readPrefersReducedMotion();
  const [displayValue, setDisplayValue] = useState(prefersReduced ? target : 0);
  const lastRef = useRef<number>(prefersReduced ? target : 0);

  useEffect(() => {
    if (prefersReduced || (typeof document !== 'undefined' && document.hidden)) {
      lastRef.current = target;
      setDisplayValue(target);
      return;
    }

    let frameId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = Math.max(0, now - start);
      const progress = Math.min(elapsed / durationMs, 1);
      // Fast ease-out cubic so the score lands crisply
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.max(0, Math.min(target, Math.round(eased * target)));

      if (next !== lastRef.current) {
        lastRef.current = next;
        setDisplayValue(next);
      }

      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    lastRef.current = 0;
    setDisplayValue(0);
    frameId = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(frameId);
  }, [target, durationMs, replayKey, prefersReduced]);

  return (
    <span className={`inline-flex items-baseline gap-1 font-display tabular-nums leading-none ${className}`}>
      <span className="inline-block min-w-[2.2ch] text-right">{displayValue}</span>
      <span className="font-mono text-[0.4em] font-bold text-ink-muted">/{max}</span>
    </span>
  );
}
