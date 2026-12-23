import type { ReactNode } from 'react';

type UnderlineAccent = 'tomato' | 'lime' | 'cobalt' | 'ink';

const STROKE_MAP: Record<UnderlineAccent, string> = {
  tomato: '#CC2C1E',
  lime: '#C8F135',
  cobalt: '#1F4BFF',
  ink: '#141414',
};

interface HandUnderlineProps {
  children: ReactNode;
  accent?: UnderlineAccent;
  thickness?: number;
  className?: string;
}

export function HandUnderline({
  children,
  accent = 'cobalt',
  thickness = 6,
  className = '',
}: HandUnderlineProps) {
  return (
    <span className={`relative inline-block ${className}`}>
      <span className="relative z-10">{children}</span>
      <svg
        aria-hidden="true"
        viewBox="0 0 220 18"
        preserveAspectRatio="none"
        className="hand-underline-svg pointer-events-none absolute -bottom-1.5 left-0 z-0 h-[0.34em] w-full overflow-visible"
      >
        <path
          d="M2 11 C46 5, 108 14, 162 8 C186 5, 204 9, 218 7"
          fill="none"
          stroke={STROKE_MAP[accent]}
          strokeWidth={thickness}
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}
