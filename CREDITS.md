# Asset & Licence Credits

Every visual and audio asset used in **Rizzume** is either an original project file in `public/stickers/`, an open-licensed library/font, or generated locally via Web Audio. **No film, TV, or celebrity meme images are used.**

## Stickers (`public/stickers/`)

All six sticker files are original placeholder SVGs created for Rizzume (Apache-2.0, matching the project licence) so you can freely display, modify, or replace them with your own art at the same pixel dimensions.

| File | Size | Used for | Source / Author | Licence |
| :--- | :--- | :--- | :--- | :--- |
| `public/stickers/no-signup.svg` | 120×120 | Landing direction seal & styleguide | Original project SVG | Apache-2.0 (free to use/swap) |
| `public/stickers/age-18.svg` | 96×96 | Landing 18+ seal & styleguide | Original project SVG | Apache-2.0 (free to use/swap) |
| `public/stickers/receipts.svg` | 148×64 | High-score reveal (`Ate, no crumbs`), fix-done & quiz-finished reaction moments | Original project SVG | Apache-2.0 (free to use/swap) |
| `public/stickers/zero-stored.svg` | 136×80 | Upload privacy seal & first-upload reaction moment | Original project SVG | Apache-2.0 (free to use/swap) |
| `public/stickers/fresh-cut.svg` | 116×56 | Solid-score reveal (`Lowkey solid`) & 3-day streak reaction moment | Original project SVG | Apache-2.0 (free to use/swap) |
| `public/stickers/roast-safe.svg` | 140×72 | Draft/mid-score reveal (`It's giving draft`, `Mid, but fixable`) reaction moment | Original project SVG | Apache-2.0 (free to use/swap) |

> **Swapping your own art:** Drop a replacement SVG or PNG with the exact same filename and pixel dimensions into `public/stickers/`, and update this file if the replacement comes from a third-party artist or pack requiring attribution.

## Favicons & Social Share Image (`public/`)

| File | Size | Used for | Source / Author | Licence |
| :--- | :--- | :--- | :--- | :--- |
| `public/favicon.svg` | Vector (64×64 viewBox) | Browser tab icon | Original project SVG | Apache-2.0 |
| `public/favicon-32x32.png` | 32×32 | Fallback PNG favicon | Generated for Rizzume | Apache-2.0 |
| `public/favicon.ico` | 16×16, 32×32 | Legacy browser favicon | Generated for Rizzume | Apache-2.0 |
| `public/apple-touch-icon.png` | 180×180 | iOS / mobile home-screen icon | Generated for Rizzume | Apache-2.0 |
| `public/og-image.jpg` | 1200×630 | OpenGraph & Twitter link preview card | Generated for Rizzume | Apache-2.0 |

## Fonts & Icons

| Asset | Source | Licence |
| :--- | :--- | :--- |
| **Archivo Black** | Google Fonts (`fonts.google.com`) | SIL Open Font License 1.1 |
| **DM Sans** | Google Fonts (`fonts.google.com`) | SIL Open Font License 1.1 |
| **IBM Plex Mono** | Google Fonts (`fonts.google.com`) | SIL Open Font License 1.1 |
| **Lucide React Icons** | `lucide-react` npm package | ISC License |

## Audio

| Sound | Implementation | Default state | Licence |
| :--- | :--- | :--- | :--- |
| Subtle stamp / tick chime | Synthesized locally with the browser Web Audio API (`src/lib/sound.ts`) — zero external audio files | **Off by default** | Original project code (Apache-2.0) |

## Animation Note

All sticker reactions use pure CSS/SVG `transform` and `opacity` keyframes (`src/index.css`), pause automatically when scrolled off screen via `IntersectionObserver`, and respect `prefers-reduced-motion`. No heavy third-party Lottie bundles or external meme GIFs are loaded.
