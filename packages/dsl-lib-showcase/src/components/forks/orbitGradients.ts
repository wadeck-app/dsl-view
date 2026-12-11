// The lit rings of the orbit-2 variants (pure: no markup). Split from ProgressActionButton so that the fork stays under the size limit of a fork.

// Accent of the lights: the theme's solid primary, readable on the page behind an outline button; the heads are white, readable on a filled one.
export const ACCENT = 'var(--color-primary-solid)';

/** Radius of the button (rounded-md); a ring outside it keeps the same centre, so its radius grows with its width. */
export const BUTTON_RADIUS = 6;

/**
 * A conic gradient of `count` comets evenly spaced around the turn: each tail fades in over `tail` percent of the turn and ends on its head.
 * `tail` must stay under the share of one comet (100 / count).
 */
export function comets(count: number, tail: number, head: string): string {
  const at = (n: number) => Math.round(n * 100) / 100;
  const stops = ['transparent 0%'];
  for (let i = 1; i <= count; i += 1) {
    const end = at((100 / count) * i);
    stops.push(`transparent ${at(end - tail)}%`, `${ACCENT} ${at(end - tail / 5)}%`, `${head} ${end}%`);
    if (end < 100) stops.push(`transparent ${at(end + 0.1)}%`);
  }
  return `conic-gradient(from 0deg, ${stops.join(', ')})`;
}

/** The head of a light that rides over the page (outside the button): the page ink, readable on a light and a dark page. */
export const INK_HEAD = 'var(--color-content)';
export const FAINT_RING = `color-mix(in srgb, ${ACCENT} 30%, transparent)`;
