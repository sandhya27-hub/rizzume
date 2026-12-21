import type { KeyboardEvent } from 'react';

/**
 * Handles ArrowLeft/ArrowRight/Home/End roving keyboard navigation for ARIA tablists.
 */
export function handleTablistKeyDown<T extends string>(
  event: KeyboardEvent<HTMLElement>,
  items: readonly T[],
  current: T,
  onSelect: (next: T) => void,
) {
  if (items.length === 0) return;
  const idx = items.indexOf(current);
  let nextIdx = -1;

  if (event.key === 'ArrowRight') {
    nextIdx = (idx + 1) % items.length;
  } else if (event.key === 'ArrowLeft') {
    nextIdx = (idx - 1 + items.length) % items.length;
  } else if (event.key === 'Home') {
    nextIdx = 0;
  } else if (event.key === 'End') {
    nextIdx = items.length - 1;
  } else {
    return;
  }

  event.preventDefault();
  const next = items[nextIdx];
  onSelect(next);

  const container = event.currentTarget;
  requestAnimationFrame(() => {
    const tabs = container.querySelectorAll<HTMLElement>('[role="tab"]');
    tabs[nextIdx]?.focus();
  });
}

/**
 * Handles ArrowUp/ArrowDown/ArrowLeft/ArrowRight keyboard selection for ARIA radiogroups.
 */
export function handleRadiogroupKeyDown(
  event: KeyboardEvent<HTMLElement>,
  count: number,
  currentIndex: number | null,
  onSelect: (nextIndex: number) => void,
  disabled = false,
) {
  if (disabled || count <= 0) return;
  let nextIdx = -1;
  const start = currentIndex === null ? 0 : currentIndex;

  if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
    nextIdx = currentIndex === null ? 0 : (start + 1) % count;
  } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
    nextIdx = currentIndex === null ? count - 1 : (start - 1 + count) % count;
  } else {
    return;
  }

  event.preventDefault();
  onSelect(nextIdx);

  const container = event.currentTarget;
  requestAnimationFrame(() => {
    const radios = container.querySelectorAll<HTMLElement>('[role="radio"]');
    radios[nextIdx]?.focus();
  });
}
