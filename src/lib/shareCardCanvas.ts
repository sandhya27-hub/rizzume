import { COPY, t, type VoiceMode } from '../copy';
import type { BadgeId } from './rewards';

export interface ShareCardPayload {
  bandId: 'draft' | 'mid' | 'solid' | 'ate';
  bandLabel: string;
  earnedBadges: BadgeId[];
  mode: VoiceMode;
}

const COLORS = {
  paper: '#F4F0E8',
  paperSurface: '#FCF9F2',
  ink: '#141414',
  inkMuted: '#4A463F',
  tomato: '#CC2C1E',
  lime: '#C8F135',
  cobalt: '#1F4BFF',
  tape: 'rgba(222, 211, 178, 0.9)',
} as const;

function getBandAccent(bandId: ShareCardPayload['bandId']): string {
  if (bandId === 'ate') return COLORS.lime;
  if (bandId === 'solid') return COLORS.cobalt;
  return COLORS.tomato;
}

function getBandTextColor(bandId: ShareCardPayload['bandId']): string {
  if (bandId === 'ate') return COLORS.ink;
  return COLORS.paperSurface;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Renders a strict privacy-safe 1080x1350 zine poster PNG containing ONLY:
 * - Score band label (no exact numeric score, no resume lines, no role, no name/email)
 * - Earned badges
 */
export function renderShareCardToCanvas(
  canvas: HTMLCanvasElement,
  payload: ShareCardPayload,
): void {
  const W = 1080;
  const H = 1350;
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background paper
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(0, 0, W, H);

  // Subtle photocopy grid dots
  ctx.fillStyle = 'rgba(20, 20, 20, 0.08)';
  for (let y = 40; y < H; y += 36) {
    for (let x = 40; x < W; x += 36) {
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // Outer card with hard offset shadow
  const cardX = 88;
  const cardY = 110;
  const cardW = W - 176;
  const cardH = H - 220;

  ctx.fillStyle = COLORS.ink;
  ctx.fillRect(cardX + 18, cardY + 18, cardW, cardH);

  ctx.fillStyle = COLORS.paperSurface;
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.lineWidth = 8;
  ctx.strokeStyle = COLORS.ink;
  ctx.strokeRect(cardX, cardY, cardW, cardH);

  // Tape strip across top
  ctx.save();
  ctx.translate(W / 2, cardY);
  ctx.rotate(-0.04);
  ctx.fillStyle = COLORS.tape;
  ctx.fillRect(-130, -28, 260, 56);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(20,20,20,0.22)';
  ctx.strokeRect(-130, -28, 260, 56);
  ctx.restore();

  // Brand header
  ctx.fillStyle = COLORS.ink;
  ctx.font = '900 54px "Archivo Black", Impact, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText('RIZZUME', cardX + 64, cardY + 76);

  ctx.font = '700 24px "IBM Plex Mono", ui-monospace, monospace';
  ctx.fillStyle = COLORS.inkMuted;
  ctx.fillText('ISSUE 01 · PRACTICE CHECK', cardX + 64, cardY + 146);

  // Divider line
  ctx.fillStyle = COLORS.ink;
  ctx.fillRect(cardX + 64, cardY + 196, cardW - 128, 6);

  // Score Band label
  ctx.font = '700 26px "IBM Plex Mono", ui-monospace, monospace';
  ctx.fillStyle = COLORS.cobalt;
  ctx.fillText('SCORE BAND', cardX + 64, cardY + 248);

  // Big band poster block with offset shadow
  const bandAccent = getBandAccent(payload.bandId);
  const bandText = getBandTextColor(payload.bandId);
  const boxX = cardX + 64;
  const boxY = cardY + 298;
  const boxW = cardW - 128;

  ctx.font = '900 78px "Archivo Black", Impact, sans-serif';
  const bandLines = wrapLines(ctx, payload.bandLabel, boxW - 72);
  const boxH = Math.max(190, bandLines.length * 92 + 78);

  ctx.fillStyle = COLORS.ink;
  ctx.fillRect(boxX + 12, boxY + 12, boxW, boxH);
  ctx.fillStyle = bandAccent;
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.lineWidth = 6;
  ctx.strokeStyle = COLORS.ink;
  ctx.strokeRect(boxX, boxY, boxW, boxH);

  ctx.fillStyle = bandText;
  bandLines.forEach((line, idx) => {
    ctx.fillText(line, boxX + 36, boxY + 42 + idx * 92);
  });

  // Badges section
  const badgesY = boxY + boxH + 74;
  ctx.font = '700 26px "IBM Plex Mono", ui-monospace, monospace';
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(
    `BADGES EARNED (${payload.earnedBadges.length}/5)`,
    cardX + 64,
    badgesY,
  );

  if (payload.earnedBadges.length === 0) {
    ctx.fillStyle = COLORS.paper;
    ctx.fillRect(cardX + 64, badgesY + 52, boxW, 110);
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 4;
    ctx.strokeStyle = COLORS.inkMuted;
    ctx.strokeRect(cardX + 64, badgesY + 52, boxW, 110);
    ctx.setLineDash([]);

    ctx.font = '700 28px "DM Sans", system-ui, sans-serif';
    ctx.fillStyle = COLORS.inkMuted;
    ctx.fillText(
      t(COPY.shareCard.noBadgesYet, payload.mode),
      cardX + 94,
      badgesY + 92,
    );
  } else {
    const colGap = 24;
    const badgeW = (boxW - colGap) / 2;
    const badgeH = 92;

    payload.earnedBadges.forEach((badgeId, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const bx = cardX + 64 + col * (badgeW + colGap);
      const by = badgesY + 52 + row * (badgeH + 22);

      const fill =
        idx % 3 === 0 ? COLORS.lime : idx % 3 === 1 ? COLORS.paper : COLORS.cobalt;
      const fg = fill === COLORS.cobalt ? COLORS.paperSurface : COLORS.ink;

      ctx.save();
      ctx.translate(bx + badgeW / 2, by + badgeH / 2);
      ctx.rotate(idx % 2 === 0 ? -0.02 : 0.02);

      ctx.fillStyle = COLORS.ink;
      ctx.fillRect(-badgeW / 2 + 6, -badgeH / 2 + 6, badgeW, badgeH);
      ctx.fillStyle = fill;
      ctx.fillRect(-badgeW / 2, -badgeH / 2, badgeW, badgeH);
      ctx.lineWidth = 5;
      ctx.strokeStyle = COLORS.ink;
      ctx.strokeRect(-badgeW / 2, -badgeH / 2, badgeW, badgeH);

      ctx.fillStyle = fg;
      ctx.font = '900 28px "Archivo Black", Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        t(COPY.rewards.badges[badgeId].title, payload.mode).toUpperCase(),
        0,
        2,
      );
      ctx.restore();
    });
  }

  // Footer privacy stamp
  const footerY = cardY + cardH - 120;
  ctx.fillStyle = COLORS.ink;
  ctx.fillRect(cardX + 64, footerY - 24, boxW, 4);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = '700 22px "IBM Plex Mono", ui-monospace, monospace';
  ctx.fillStyle = COLORS.inkMuted;
  ctx.fillText('NO PERSONAL DETAILS · SCORE BAND & BADGES ONLY', cardX + 64, footerY + 2);
  ctx.fillStyle = COLORS.ink;
  ctx.fillText('Practice feedback, not a hiring or ATS result.', cardX + 64, footerY + 38);
}
