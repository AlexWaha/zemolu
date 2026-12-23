// The Glass style's wallpaper: crisp folds in the scheme colors, so the refraction has something to bend.
// Shown only without a background image. The base colors and lightness steps are in styles/boards/glass.css.

/** A color of the wallpaper: lightness step 1-3, a share of the base chroma, a hue turn. */
const tint = (step: number, chroma: number, hue: number) => `oklch(from var(--zm-wall) var(--zm-l${step}) calc(var(--zm-c) * ${chroma}) calc(h + ${hue}))`;

/** Gradient geometry and its two colors. */
const FILLS = [
  { x2: 1, y2: 1, from: tint(1, 1, 0), to: tint(2, 0.9, 15) },
  { x2: 1, y2: 0.7, from: tint(2, 1.2, 30), to: tint(1, 0.9, 60) },
  { x2: 0.9, y2: 1, from: tint(3, 1.1, 10), to: tint(2, 1.3, 55) },
  { x1: 1, x2: 0, y2: 1, from: tint(1, 0.8, -15), to: tint(3, 1.2, 0) },
  // the lowest fold carries a touch of the accent, so every scheme shows its own
  { x2: 1, from: `color-mix(in oklab, ${tint(3, 1.1, 40)}, var(--accent) 25%)`, to: `color-mix(in oklab, ${tint(1, 1.2, 0)}, var(--accent) 12%)` },
];

const FOLDS = [
  'M-50 330C250 60 480 60 760 210S1300 380 1650 40V1050H-50Z',
  'M-50 560C200 300 520 260 800 430s520 190 850-60V1050H-50Z',
  'M-50 690C240 560 420 480 720 640s560 210 930-30V1050H-50Z',
  'M-50 930C260 700 560 690 820 830s520 130 830-60V1050H-50Z',
];

export const Wallpaper = () => (
  <svg class="zm-wall" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      {FILLS.map(({ from, to, ...line }, i) => (
        <linearGradient id={`zm-wall-${i}`} {...line}>
          <stop style={{ stopColor: from }} />
          <stop offset="1" style={{ stopColor: to }} />
        </linearGradient>
      ))}
      {/* room above: the lowest fold is low, and a shadow cut by the region shows as a straight line */}
      <filter id="zm-fold" x="-10%" y="-35%" width="120%" height="145%">
        <feDropShadow dx="-8" dy="-14" stdDeviation="26" flood-color="#000" flood-opacity="0.3" />
      </filter>
    </defs>
    <rect width="1600" height="1000" fill="url(#zm-wall-0)" />
    {FOLDS.map((d, i) => (
      <g filter="url(#zm-fold)">
        <path fill={`url(#zm-wall-${i + 1})`} d={d} />
      </g>
    ))}
  </svg>
);
