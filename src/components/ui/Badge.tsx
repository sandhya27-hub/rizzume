import type { ReactNode } from 'react';

export type BadgeTone = 'lime' | 'tomato' | 'cobalt' | 'paper' | 'ink';

interface BadgeProps {
  tone?: BadgeTone;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  lime: 'bg-lime text-ink border-ink',
  tomato: 'bg-tomato text-paper-surface border-ink',
  cobalt: 'bg-cobalt text-paper-surface border-ink',
  paper: 'bg-paper-surface text-ink border-ink',
  ink: 'bg-ink text-paper-surface border-ink',
};

export function Badge({
  tone = 'paper',
  icon,
  children,
  className = '',
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap border-2 px-2.5 py-1 font-mono text-xs font-bold uppercase tracking-wide shadow-[2px_2px_0px_#141414] ${TONE_CLASSES[tone]} ${className}`}
    >
      {icon ? <span aria-hidden="true" className="shrink-0">{icon}</span> : null}
      <span>{children}</span>
    </span>
  );
}
