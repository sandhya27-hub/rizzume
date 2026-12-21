import { useState } from 'react';
import { m } from 'motion/react';
import { STICKER_SPECS, type StickerId } from '../../lib/stickers';

interface StickerProps {
  id: StickerId;
  tilt?: number;
  scale?: number;
  slap?: boolean;
  delay?: number;
  lazy?: boolean;
  className?: string;
}

export function Sticker({
  id,
  tilt = -4,
  scale = 1,
  slap = true,
  delay = 0,
  lazy = false,
  className = '',
}: StickerProps) {
  const spec = STICKER_SPECS[id];
  const [failed, setFailed] = useState(false);

  const renderWidth = Math.round(spec.width * scale);
  const renderHeight = Math.round(spec.height * scale);

  const content = failed ? (
    <div
      style={{ width: renderWidth, height: renderHeight }}
      className="flex items-center justify-center border-[3px] border-ink bg-paper-surface p-2 text-center font-display text-xs leading-tight text-ink shadow-[3px_3px_0px_#141414]"
    >
      {spec.alt}
    </div>
  ) : (
    <img
      src={spec.src}
      width={renderWidth}
      height={renderHeight}
      alt={spec.alt}
      loading={lazy ? 'lazy' : 'eager'}
      decoding="async"
      draggable={false}
      onError={() => setFailed(true)}
      className="block select-none"
      style={{ width: renderWidth, height: renderHeight }}
    />
  );

  if (!slap) {
    return (
      <div
        className={`inline-block shrink-0 ${className}`}
        style={{ transform: `rotate(${tilt}deg)` }}
      >
        {content}
      </div>
    );
  }

  return (
    <m.div
      initial={{ opacity: 0, scale: 1.24, rotate: tilt - 8, y: -10 }}
      animate={{ opacity: 1, scale: 1, rotate: tilt, y: 0 }}
      transition={{
        type: 'spring',
        stiffness: 420,
        damping: 24,
        mass: 0.7,
        delay,
      }}
      className={`inline-block shrink-0 ${className}`}
    >
      {content}
    </m.div>
  );
}
