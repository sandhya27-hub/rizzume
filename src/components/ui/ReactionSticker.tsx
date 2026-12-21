import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { VoiceMode } from '../../copy';
import type { ReactionSpec } from '../../lib/reactions';
import { STICKER_SPECS } from '../../lib/stickers';

interface ReactionStickerProps {
  reaction: ReactionSpec;
  mode: VoiceMode;
  compact?: boolean;
  className?: string;
}

/**
 * Displays a single local sticker reaction using pure CSS transform/opacity
 * keyframes. Automatically pauses when scrolled off screen via
 * IntersectionObserver, never gets stuck invisible if updated off screen,
 * and respects prefers-reduced-motion.
 */
export function ReactionSticker({
  reaction,
  mode,
  compact = false,
  className = '',
}: ReactionStickerProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(true);
  const [settledTrigger, setSettledTrigger] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    const node = wrapperRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInView(entry.isIntersecting);
        }
      },
      { threshold: 0.1 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const spec = STICKER_SPECS[reaction.stickerId];
  const scale = compact ? 0.62 : 0.78;
  const width = Math.round(spec.width * scale);
  const height = Math.round(spec.height * scale);
  const caption = mode === 'genz' ? reaction.captionGenz : reaction.captionPlain;
  const shouldAnimate = inView && settledTrigger !== reaction.trigger;

  const badgeBg =
    reaction.tone === 'lime'
      ? 'bg-lime text-ink'
      : reaction.tone === 'cobalt'
        ? 'bg-cobalt text-paper-surface'
        : 'bg-tomato text-paper-surface';

  const wrapperStyle = {
    '--reaction-tilt': `${reaction.tilt}deg`,
    animationPlayState: shouldAnimate ? 'running' : 'paused',
  } as CSSProperties;

  return (
    <div
      ref={wrapperRef}
      key={reaction.trigger}
      data-reaction-trigger={reaction.trigger}
      data-in-view={inView ? 'true' : 'false'}
      onAnimationEnd={() => setSettledTrigger(reaction.trigger)}
      style={wrapperStyle}
      className={`zine-reaction-slap ${shouldAnimate ? 'zine-reaction-slap-active' : ''} inline-flex items-center gap-3 ${
        compact ? 'flex-row' : 'flex-col sm:flex-row'
      } ${className}`}
    >
      {imgFailed ? (
        <span
          style={{ width, height }}
          className="inline-flex shrink-0 items-center justify-center border-2 border-ink bg-paper-surface px-2 text-center font-display text-[11px] leading-tight text-ink shadow-[3px_3px_0px_#141414]"
        >
          {spec.alt}
        </span>
      ) : (
        <img
          src={spec.src}
          width={width}
          height={height}
          alt={spec.alt}
          loading={compact ? 'lazy' : 'eager'}
          decoding="async"
          draggable={false}
          onError={() => setImgFailed(true)}
          className="block shrink-0 select-none"
          style={{ width, height }}
        />
      )}

      <span
        className={`inline-block border-2 border-ink px-2.5 py-1 font-mono text-[11px] font-bold leading-snug shadow-[2px_2px_0px_#141414] ${badgeBg}`}
      >
        {caption}
      </span>
    </div>
  );
}
