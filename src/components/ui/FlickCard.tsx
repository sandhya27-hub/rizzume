import { AnimatePresence, m } from 'motion/react';
import { Card } from './Card';
import { Button } from './Button';
import { ArrowRight, RotateCcw } from 'lucide-react';

export interface FlickCardItem {
  id: string;
  title: string;
  body: string;
  tone: 'paper' | 'lime' | 'ruled';
}

interface FlickCardDeckProps {
  cards: FlickCardItem[];
  currentIndex: number;
  emptyText: string;
  flickLabel: string;
  resetLabel: string;
  onFlick: () => void;
  onReset: () => void;
}

export function FlickCardDeck({
  cards,
  currentIndex,
  emptyText,
  flickLabel,
  resetLabel,
  onFlick,
  onReset,
}: FlickCardDeckProps) {
  const activeCard = cards[currentIndex];
  const nextCard = cards[currentIndex + 1];

  return (
    <div className="space-y-4">
      <div className="relative min-h-[168px]">
        {nextCard ? (
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-2 z-0 translate-x-2 translate-y-1.5 border-[3px] border-ink bg-paper-deep p-5 opacity-85"
          >
            <p className="font-display text-lg text-ink">{nextCard.title}</p>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{nextCard.body}</p>
          </div>
        ) : null}

        <AnimatePresence mode="popLayout">
          {activeCard ? (
            <m.div
              key={activeCard.id}
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, x: 240, rotate: 10, scale: 0.94 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 will-change-transform"
            >
              <Card tone={activeCard.tone} shadow="md" tape="top-left">
                <p className="font-mono text-xs font-bold tabular-nums text-ink-muted">
                  {currentIndex + 1} / {cards.length}
                </p>
                <h4 className="mt-1 font-display text-xl leading-tight text-ink">
                  {activeCard.title}
                </h4>
                <p className="mt-2 text-base leading-relaxed text-ink">
                  {activeCard.body}
                </p>
              </Card>
            </m.div>
          ) : (
            <m.div
              key="empty"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="relative z-10"
            >
              <Card tone="paper" shadow="sm" className="text-center">
                <p className="text-base font-bold text-ink">{emptyText}</p>
              </Card>
            </m.div>
          )}
        </AnimatePresence>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {activeCard ? (
          <Button
            variant="primary"
            onClick={onFlick}
            icon={<ArrowRight className="h-4 w-4" />}
          >
            {flickLabel}
          </Button>
        ) : null}
        <Button
          variant="secondary"
          onClick={onReset}
          icon={<RotateCcw className="h-4 w-4" />}
          iconPosition="left"
        >
          {resetLabel}
        </Button>
      </div>
    </div>
  );
}
