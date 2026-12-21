export interface ColorSwatch {
  name: string;
  token: string;
  hex: string;
  role: string;
  onTextHex: string;
  onTextLabel: string;
}

export const COLOR_SWATCHES: ColorSwatch[] = [
  {
    name: 'Photocopy Paper',
    token: '--color-paper',
    hex: '#F4F0E8',
    role: 'Primary background canvas',
    onTextHex: '#141414',
    onTextLabel: 'Ink #141414',
  },
  {
    name: 'Card Sheet',
    token: '--color-paper-surface',
    hex: '#FAF8F4',
    role: 'Flat card surface',
    onTextHex: '#141414',
    onTextLabel: 'Ink #141414',
  },
  {
    name: 'Near-Black Ink',
    token: '--color-ink',
    hex: '#141414',
    role: 'Body copy, borders, offset shadows',
    onTextHex: '#FAF8F4',
    onTextLabel: 'Card Sheet #FAF8F4',
  },
  {
    name: 'Muted Ink',
    token: '--color-ink-muted',
    hex: '#47443E',
    role: 'Secondary copy and captions',
    onTextHex: '#FAF8F4',
    onTextLabel: 'Card Sheet #FAF8F4',
  },
  {
    name: 'Tomato Red',
    token: '--color-tomato',
    hex: '#CC2C1E',
    role: 'Primary roast accent & urgent CTAs',
    onTextHex: '#FAF8F4',
    onTextLabel: 'Card Sheet #FAF8F4',
  },
  {
    name: 'Acid Lime',
    token: '--color-lime',
    hex: '#C8F135',
    role: 'Fixes, highlights, earned rewards',
    onTextHex: '#141414',
    onTextLabel: 'Ink #141414',
  },
  {
    name: 'Cobalt Blue',
    token: '--color-cobalt',
    hex: '#1F4BFF',
    role: 'Focus ring, underlines, quiz accents',
    onTextHex: '#FAF8F4',
    onTextLabel: 'Card Sheet #FAF8F4',
  },
  {
    name: 'Masking Tape',
    token: '--color-tape',
    hex: '#E4DCBF',
    role: 'Decorative tape strips',
    onTextHex: '#141414',
    onTextLabel: 'Ink #141414',
  },
];

function srgbToLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function hexToRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const lumA = hexToRelativeLuminance(hexA);
  const lumB = hexToRelativeLuminance(hexB);
  const light = Math.max(lumA, lumB);
  const dark = Math.min(lumA, lumB);
  return Number(((light + 0.05) / (dark + 0.05)).toFixed(2));
}

export function passesWcagAA(ratio: number, isLargeText = false): boolean {
  return ratio >= (isLargeText ? 3.0 : 4.5);
}
