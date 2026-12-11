import type { ProgressEffect } from './ProgressActionButton.js';

// The data of the sparkle variants (pure: no markup). Split from ProgressActionButton so that the fork stays under the size limit of a fork.

export type Shape = 'dot' | 'diamond' | 'line' | 'ring';
/** shoot: a straight departure along its angle; streak: the same, stretched while it flies; fall: gravity (fx, fy); spiral: turns around its start while it leaves. */
export type Fly = 'shoot' | 'streak' | 'fall' | 'spiral';
export interface Spec {
  /** Where the particle starts, as CSS left/top inside the button box. */
  x: string;
  y: string;
  /** Direction of the departure in degrees (0 = right, -90 = up, 90 = down); for a spiral, the starting angle. */
  angle?: number;
  /** Distance travelled in px (shoot, streak, spiral). */
  dist?: number;
  /** End offset in px (fall). */
  fx?: number;
  fy?: number;
  shape: Shape;
  size: number;
  fly: Fly;
  dur: number;
  /** Negative: the first frame is already populated. */
  delay: number;
  ease: string;
  /** Final scale (default 0.3). */
  end?: number;
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const lerp = (a: number, b: number, i: number, n: number) => (n <= 1 ? a : a + ((b - a) * i) / (n - 1));
const pct = (v: number) => `${v}%`;
/** Negative delay of the i-th particle: they are spread over the loop and the first frame is already populated. */
const lag = (i: number, step: number, base = 0) => -Math.round((base + i * step) * 100) / 100;

const UP = [-10, 6, -4, 12, -8, 4, -12];
const BURST: ReadonlyArray<readonly [number, number, number]> = [
  [25, 0, -115], [50, 0, -90], [75, 0, -65],
  [25, 100, 115], [50, 100, 90], [75, 100, 65],
  [0, 30, 195], [0, 70, 165], [100, 30, -15], [100, 70, 15],
  [0, 0, -140], [100, 0, -40], [0, 100, 140], [100, 100, 40],
];
const CORNERS: ReadonlyArray<readonly [number, number, readonly number[]]> = [
  [0, 0, [-150, -135, -120]],
  [100, 0, [-60, -45, -30]],
  [100, 100, [30, 45, 60]],
  [0, 100, [120, 135, 150]],
];
const POP_SHAPES: readonly Shape[] = ['dot', 'diamond', 'dot'];
const POP_SIZES = [3, 3.5, 2.5] as const;

/** The ten sparkle variants, each a different mix of direction, shape, speed, easing and count. */
export const SPARKLE_PARTICLES: Record<Extract<ProgressEffect, `sparkle-${number}`>, Spec[]> = {
  // Round dots rising from the top edge, slightly tilted (the original dsl-ui sparkle, rounder and neutral).
  'sparkle-1': range(7).map((i) => ({
    x: pct(lerp(8, 92, i, 7)), y: '0%', angle: -90 + (UP[i] ?? 0), dist: 24 + ((i * 7) % 11),
    shape: 'dot', size: [3, 4, 2.5, 3.5, 3, 2.5, 4][i] ?? 3, fly: 'shoot', dur: 1.5 + (i % 3) * 0.2, delay: lag(i, 0.26), ease: 'ease-out',
  })),
  // A radial burst from the whole border, every dot leaving at once and decelerating.
  'sparkle-2': BURST.map(([x, y, angle], i) => ({
    x: pct(x), y: pct(y), angle, dist: 26 + (i % 3) * 7,
    shape: 'dot', size: 3, fly: 'shoot', dur: 1.6, delay: lag(i % 2, 0.04, 0.1), ease: 'cubic-bezier(0.1, 0.7, 0.3, 1)', end: 0.2,
  })),
  // Tiny diamonds drifting up and to the right at 45 degrees, at a constant pace.
  'sparkle-3': range(6).map((i) => ({
    x: i < 4 ? pct(lerp(6, 70, i, 4)) : '100%', y: i < 4 ? '0%' : pct(i === 4 ? 25 : 60), angle: -45, dist: 34,
    shape: 'diamond', size: [4, 3, 5, 3.5, 4.5, 3][i] ?? 4, fly: 'shoot', dur: 2, delay: lag(i, 0.33), ease: 'linear',
  })),
  // Short streaks shooting out of the left and right sides.
  'sparkle-4': range(7).map((i) => ({
    x: i < 4 ? '0%' : '100%', y: pct(i < 4 ? [18, 42, 66, 88][i] ?? 50 : [30, 54, 78][i - 4] ?? 50), angle: i < 4 ? 180 : 0,
    dist: [30, 40, 34, 44, 36, 42, 32][i] ?? 36, shape: 'line', size: [3, 3.5, 3, 4, 3.5, 3, 3.5][i] ?? 3, fly: 'streak',
    dur: 1 + (i % 3) * 0.15, delay: lag(i, 0.17), ease: 'ease-in-out',
  })),
  // Drops leaving the bottom edge and falling with gravity.
  'sparkle-5': range(7).map((i) => ({
    x: pct(lerp(10, 90, i, 7)), y: '100%', fx: [-5, 4, -3, 6, -6, 3, -4][i] ?? 0, fy: [34, 42, 38, 46, 36, 44, 40][i] ?? 38,
    shape: 'dot', size: [3, 4, 3, 3.5, 3, 4, 3][i] ?? 3, fly: 'fall', dur: 1.2 + (i % 3) * 0.2, delay: lag(i, 0.23), ease: 'linear',
  })),
  // Dots turning as they leave both ends of the button.
  'sparkle-6': range(8).map((i) => ({
    x: i < 4 ? '6%' : '94%', y: '50%', angle: (i % 4) * 90 + (i < 4 ? 0 : 45), dist: i < 4 ? 30 : 34,
    shape: 'dot', size: 3, fly: 'spiral', dur: 2.2, delay: lag(i, 0.28), ease: 'ease-out',
  })),
  // Small rings that grow as they rise, with a few tiny dots between them.
  'sparkle-7': [
    ...range(5).map((i): Spec => ({
      x: pct([14, 32, 52, 70, 88][i] ?? 50), y: '0%', angle: -90 + ([-6, 5, -3, 8, -7][i] ?? 0), dist: [22, 28, 24, 30, 26][i] ?? 25,
      shape: 'ring', size: 7, fly: 'shoot', dur: 1.9, delay: lag(i, 0.38), ease: 'ease-out', end: 2.2,
    })),
    ...range(3).map((i): Spec => ({
      x: pct([24, 60, 80][i] ?? 50), y: '0%', angle: -90, dist: 18, shape: 'dot', size: 2.5, fly: 'shoot', dur: 1.5, delay: lag(i, 0.5, 0.3), ease: 'ease-out',
    })),
  ],
  // A fountain of diamonds fanning out from the top centre in three waves.
  'sparkle-8': range(9).map((i) => ({
    x: pct(50 + (i - 4) * 2.5), y: '0%', angle: -90 + (i - 4) * 14, dist: 26 + (4 - Math.abs(i - 4)) * 3,
    shape: 'diamond', size: 3.5, fly: 'shoot', dur: 1.3, delay: lag(i % 3, 0.43), ease: 'ease-out',
  })),
  // Thin vertical streaks rising from the bottom edge, through the button and beyond its top.
  'sparkle-9': range(6).map((i) => ({
    x: pct(lerp(10, 90, i, 6)), y: '100%', angle: -90, dist: 46,
    shape: 'line', size: 3.5, fly: 'streak', dur: [1.1, 1.4, 1.2, 1.5, 1.15, 1.35][i] ?? 1.2, delay: lag(i, 0.22), ease: 'ease-in',
  })),
  // Short mixed pops from the four corners, one corner after the other.
  'sparkle-10': CORNERS.flatMap(([x, y, angles], c) =>
    angles.map((angle, k): Spec => ({
      x: pct(x), y: pct(y), angle, dist: 14 + k * 4, shape: POP_SHAPES[k] ?? 'dot', size: POP_SIZES[k] ?? 3,
      fly: 'shoot', dur: 1.4, delay: lag(k, 0.04, c * 0.35), ease: 'cubic-bezier(0.2, 0.9, 0.3, 1)', end: 0.2,
    })),
  ),
};
