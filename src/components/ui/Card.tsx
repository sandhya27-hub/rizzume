import type { HTMLAttributes, ReactNode } from 'react';

export type CardTone = 'paper' | 'ruled' | 'lime' | 'cobalt' | 'tomato' | 'ink';
export type TapePosition = 'none' | 'top-center' | 'corners' | 'top-left';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: CardTone;
  tape?: TapePosition;
  shadow?: 'sm' | 'md' | 'lg' | 'none';
  children: ReactNode;
}

const TONE_CLASSES: Record<CardTone, string> = {
  paper: 'bg-paper-surface text-ink',
  ruled: 'zine-ruled text-ink',
  lime: 'bg-lime text-ink',
  cobalt: 'bg-cobalt text-paper-surface',
  tomato: 'bg-tomato text-paper-surface',
  ink: 'bg-ink text-paper-surface',
};

const SHADOW_CLASSES = {
  none: '',
  sm: 'shadow-[3px_3px_0px_#141414]',
  md: 'shadow-[5px_5px_0px_#141414]',
  lg: 'shadow-[8px_8px_0px_#141414]',
};

export function Card({
  tone = 'paper',
  tape = 'none',
  shadow = 'md',
  className = '',
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={`relative border-[3px] border-ink p-5 ${TONE_CLASSES[tone]} ${SHADOW_CLASSES[shadow]} ${className}`}
      {...props}
    >
      {tape === 'top-center' ? (
        <span
          aria-hidden="true"
          className="zine-tape pointer-events-none absolute -top-3.5 left-1/2 z-10 h-6 w-24 -translate-x-1/2 -rotate-2"
        />
      ) : null}

      {tape === 'top-left' ? (
        <span
          aria-hidden="true"
          className="zine-tape pointer-events-none absolute -top-3 left-5 z-10 h-6 w-20 -rotate-6"
        />
      ) : null}

      {tape === 'corners' ? (
        <>
          <span
            aria-hidden="true"
            className="zine-tape pointer-events-none absolute -top-2.5 -left-4 z-10 h-5 w-16 -rotate-[28deg]"
          />
          <span
            aria-hidden="true"
            className="zine-tape pointer-events-none absolute -right-4 -bottom-2.5 z-10 h-5 w-16 -rotate-[24deg]"
          />
        </>
      ) : null}

      {children}
    </div>
  );
}
