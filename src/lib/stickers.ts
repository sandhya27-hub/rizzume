export interface StickerSpec {
  id: string;
  src: string;
  width: number;
  height: number;
  alt: string;
  note: string;
}

export const STICKER_SPECS = {
  noSignup: {
    id: 'noSignup',
    src: '/stickers/no-signup.svg',
    width: 120,
    height: 120,
    alt: 'No login stamp',
    note: 'Circular seal — swap with 120x120 SVG or PNG',
  },
  age18: {
    id: 'age18',
    src: '/stickers/age-18.svg',
    width: 96,
    height: 96,
    alt: '18 plus only stamp',
    note: 'Starburst seal — swap with 96x96 SVG or PNG',
  },
  receipts: {
    id: 'receipts',
    src: '/stickers/receipts.svg',
    width: 148,
    height: 64,
    alt: 'Show the receipts label',
    note: 'Wide label — swap with 148x64 SVG or PNG',
  },
  zeroStored: {
    id: 'zeroStored',
    src: '/stickers/zero-stored.svg',
    width: 136,
    height: 80,
    alt: 'Zero stored stamp',
    note: 'Privacy seal — swap with 136x80 SVG or PNG',
  },
  freshCut: {
    id: 'freshCut',
    src: '/stickers/fresh-cut.svg',
    width: 116,
    height: 56,
    alt: '60 second score stamp',
    note: 'Slanted tag — swap with 116x56 SVG or PNG',
  },
  roastSafe: {
    id: 'roastSafe',
    src: '/stickers/roast-safe.svg',
    width: 140,
    height: 72,
    alt: 'Fix included label',
    note: 'Stamp box — swap with 140x72 SVG or PNG',
  },
} as const satisfies Record<string, StickerSpec>;

export type StickerId = keyof typeof STICKER_SPECS;
