import localFont from 'next/font/local'

// Barlow Condensed for scores, dates, clocks and program names, as the Sports boards draw them (src/app/fonts/README.md). Loaded only by the Sports layout.
export const sportsCondensed = localFont({
  display: 'swap',
  variable: '--font-sports-condensed',
  src: [
    { path: '../../app/fonts/barlow-condensed-600.woff2', style: 'normal', weight: '600' },
    { path: '../../app/fonts/barlow-condensed-700.woff2', style: 'normal', weight: '700' },
  ],
})

/** The class for condensed numerals and names (a board's `.cn`). */
export const CONDENSED = 'font-[family-name:var(--font-sports-condensed),Arial,sans-serif] font-bold tabular-nums'
