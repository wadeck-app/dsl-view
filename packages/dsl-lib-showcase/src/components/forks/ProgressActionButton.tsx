import React from 'react';
import { ActionButton, reportAuthoringMistake } from '@wadeck-app/dsl-ui';

export const PROGRESS_EFFECTS = [
  'dots', 'dots-1', 'dots-2', 'dots-3',
  'ring', 'ring-1', 'ring-2', 'ring-3',
  'sweep-1', 'sweep-2', 'sweep-3',
  'orbit-1', 'orbit-2', 'orbit-3',
  'orbit-2-1', 'orbit-2-2', 'orbit-2-3', 'orbit-2-4', 'orbit-2-5',
  'sparkle-1', 'sparkle-2', 'sparkle-3', 'sparkle-4', 'sparkle-5', 'sparkle-6', 'sparkle-7', 'sparkle-8', 'sparkle-9', 'sparkle-10',
] as const;
export type ProgressEffect = (typeof PROGRESS_EFFECTS)[number];

export const BUSY_ICONS = ['keep', 'loader'] as const;
export type BusyIcon = (typeof BUSY_ICONS)[number];

export interface ProgressActionButtonProps {
  /** Name of the `$actions` entry this button runs (same meaning as ActionButton). */
  action: string;
  /** Visible text. */
  label: string;
  /** Values for the `{placeholders}` of the action url. @resolveDeep */
  params?: Record<string, unknown>;
  /** JSON body of the request. @resolveDeep */
  body?: Record<string, unknown>;
  /** An icon name from the YAML icon vocabulary. @iconProp */
  icon?: string;
  /** Show only the icon (needs `icon`). */
  iconOnly?: boolean;
  variant?: 'primary' | 'secondary' | 'danger' | 'danger-outline' | 'success' | 'neutral' | 'ghost';
  size?: 'xs' | 'sm' | 'md';
  /** Keeps the button off. */
  disabled?: boolean;
  /** Why the button is off; shown as a tooltip while it is. */
  disabledReason?: string;
  /**
   * What is drawn over the button while the action runs, from the first render of the wait.
   * dots (three waving dots), dots-1 (bouncing dots), dots-2 (five dots in a fading wave), dots-3 (three dots orbiting);
   * ring (a spinning ring), ring-1 (a thin arc with a gradient tail), ring-2 (two concentric rings turning in opposite ways), ring-3 (a dashed arc growing and shrinking);
   * sweep-1 (a diagonal gloss crossing), sweep-2 (a soft column going back and forth), sweep-3 (a light wiping from edge to edge);
   * orbit-1 (a gradient light travelling along the border), orbit-2 (two comets on the border), orbit-3 (a hard border segment pulsing on a faint ring);
   * orbit-2-1 (two big balls with a trail riding outside the border), orbit-2-2 (three medium balls evenly spaced on the border line), orbit-2-3 (two long comets running in opposite ways),
   * orbit-2-4 (two balls whose track swings out and back), orbit-2-5 (a pulsing halo and two small comets);
   * sparkle-1 (round dots rising from the top edge), sparkle-2 (a synchronized radial burst of dots from the whole border), sparkle-3 (diamonds drifting up-right at 45 degrees),
   * sparkle-4 (short streaks leaving the left and right sides), sparkle-5 (drops falling from the bottom edge), sparkle-6 (dots spiralling out of both ends),
   * sparkle-7 (small rings expanding as they rise), sparkle-8 (a fan of diamonds from the top), sparkle-9 (vertical streaks rising through the button), sparkle-10 (mixed pops from the four corners).
   * The sparkle and orbit-2 families draw outside the button box (never clipped), in the page ink with a surface rim (no hue, no stars), and the label stays visible.
   * An unknown value is reported and shows dots.
   * @default 'dots'
   */
  effect?: ProgressEffect;
  /**
   * What happens to the button's icon while the action runs (needs `icon`): keep (the icon stays and the effect is drawn around it),
   * loader (the icon is replaced by a small spinning loader of the same size: the button keeps its size, the label stays).
   * An unknown value is reported and keeps the icon.
   * @default 'keep'
   */
  busyIcon?: BusyIcon;
  /**
   * Runs an action of the page's `$actions`. Defaults to the page's `ctx.onAction`, so a page needs no wiring.
   * @ctxDefault
   */
  onAction?: (action: string, params: Record<string, unknown>, options?: { body?: Record<string, unknown> }) => Promise<void> | void;
  /**
   * Actions currently running, by action name. Defaults to the page's `$ctx.$actionPending`.
   * @ctxDefault $actionPending
   */
  actionPending?: Record<string, boolean>;
}

function isBusyIcon(value: unknown): value is BusyIcon {
  return (BUSY_ICONS as readonly unknown[]).includes(value);
}

/** The vocabulary has no loader glyph: the single-arrow circle turning reads as one, and takes the same icon box as any other icon. */
const LOADER_ICON = 'rotate-cw';
const SPIN_CLASSES = ['animate-spin', 'motion-reduce:animate-none'] as const;

function isProgressEffect(value: unknown): value is ProgressEffect {
  return (PROGRESS_EFFECTS as readonly unknown[]).includes(value);
}

type Vars = React.CSSProperties & Record<`--${string}`, string>;

// Accent of the lights: the theme's solid primary, readable on the page behind an outline button; the heads are white, readable on a filled one.
const ACCENT = 'var(--color-primary-solid)';

/** Keeps only the outer 2px of the layer (the button's own border): the light is ON the border, not inside it. */
const BORDER_ONLY: React.CSSProperties = {
  padding: 2,
  WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
  WebkitMaskComposite: 'xor',
  mask: 'linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)',
};

/**
 * A border light: `gradient` is a conic gradient on a square turning around the button's centre, seen only through the border.
 * With reduced motion the turning square is replaced by a calm, still ring.
 */
function BorderLight({ effect, gradient, turn, extra }: { effect: ProgressEffect; gradient: string; turn: string; extra?: React.ReactNode }) {
  return (
    <span aria-hidden="true" data-progress-effect={effect} className={`${BASE} overflow-hidden`} style={BORDER_ONLY}>
      {extra}
      <span className={`absolute left-1/2 top-1/2 aspect-square w-[260%] ${turn} motion-reduce:hidden`} style={{ background: gradient }} />
      <span className="absolute inset-0 hidden motion-reduce:block" style={{ background: `color-mix(in srgb, ${ACCENT} 55%, white)` }} />
    </span>
  );
}

/** The sparkle and orbit-2 families float outside the button box: the layer is never clipped, takes no room and catches no click. */
const RIM_COLOR = 'color-mix(in srgb, var(--color-surface) 80%, transparent)';
// A rim of the surface colour keeps a particle readable for the moment it still crosses a filled button, whatever the fill.
const RIM = 'shadow-[0_0_0_1px_var(--fx-rim)]';

/**
 * The shared frame of the families that draw outside the button. The ink is the page's (`text-content`), not the button's: the layer is
 * a sibling of the button, over the page behind it, so it reads on a filled, an outline and a danger button alike and carries no hue.
 * With reduced motion the moving elements are hidden and a calm, still ring around the button answers instead.
 */
function OutsideLayer({ effect, ring = 'reduced', children }: { effect: ProgressEffect; ring?: 'reduced' | 'visible'; children: React.ReactNode }) {
  return (
    <span aria-hidden="true" data-progress-effect={effect} className={`${BASE} text-content`} style={{ '--fx-rim': RIM_COLOR } as Vars}>
      {children}
      <span className={`absolute -inset-[3px] rounded-[7px] border border-current opacity-40 ${ring === 'visible' ? 'block' : 'hidden'} motion-reduce:block`} />
    </span>
  );
}

type Shape = 'dot' | 'diamond' | 'line' | 'ring';
/** shoot: a straight departure along its angle; streak: the same, stretched while it flies; fall: gravity (fx, fy); spiral: turns around its start while it leaves. */
type Fly = 'shoot' | 'streak' | 'fall' | 'spiral';
interface Spec {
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

const FLY_CLASS: Record<Fly, string> = {
  shoot: 'animate-fx-shoot',
  streak: 'animate-fx-streak',
  fall: 'animate-fx-fall',
  spiral: 'animate-fx-spiral',
};
const SHAPE_CLASS: Record<Shape, string> = {
  dot: 'rounded-full bg-current',
  diamond: 'rotate-45 bg-current',
  line: 'rounded-full bg-current',
  ring: 'rounded-full border border-current',
};

/** A particle: a static outer box carries the position and the direction, the inner one the animation, the shape is centred on it. */
function Particle({ p }: { p: Spec }) {
  const w = p.shape === 'line' ? p.size * 3.2 : p.size;
  const h = p.shape === 'line' ? 1.5 : p.size;
  const vars: Vars = {
    '--fx-d': `${p.dist ?? 0}px`,
    '--fx-x': `${p.fx ?? 0}px`,
    '--fx-y': `${p.fy ?? 0}px`,
    '--fx-s1': String(p.end ?? 0.3),
    '--fx-a0': `${p.angle ?? 0}deg`,
    animationDelay: `${p.delay}s`,
    animationDuration: `${p.dur}s`,
    animationTimingFunction: p.ease,
  };
  return (
    <span className="absolute" style={{ left: p.x, top: p.y, transform: p.fly === 'spiral' ? undefined : `rotate(${p.angle ?? 0}deg)` }}>
      <span data-particle={p.shape} data-fly={p.fly} className={`absolute block ${FLY_CLASS[p.fly]} motion-reduce:animate-none motion-reduce:hidden`} style={vars}>
        <span className={`block ${SHAPE_CLASS[p.shape]} ${RIM}`} style={{ width: w, height: h, marginLeft: -w / 2, marginTop: -h / 2 }} />
      </span>
    </span>
  );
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
const SPARKLE_PARTICLES: Record<Extract<ProgressEffect, `sparkle-${number}`>, Spec[]> = {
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

/**
 * The rails of the orbit-2 variants: a box a few px LARGER than the button (`-inset-*`), so what rides on it goes outside the border.
 * The path is the rounded rectangle of this box (CSS offset-path), shared by every rider through --fx-path. `swing` animates the
 * inset itself: the track leaves the button and comes back.
 */
function Track({ inset, radius, swing = false, children }: { inset: string; radius: number; swing?: boolean; children: React.ReactNode }) {
  return (
    <span
      data-track=""
      className={`absolute ${inset} ${swing ? 'animate-fx-swing motion-reduce:animate-none ' : ''}motion-reduce:hidden`}
      style={{ '--fx-path': `inset(0px round ${radius}px)` } as Vars}
    >
      {children}
    </span>
  );
}

/** One ball riding the track. Its animation delay places it on the loop; a negative one starts it already moving. */
function Rider({ size, opacity = 1, dur, delay, reverse }: { size: number; opacity?: number; dur: number; delay: number; reverse?: boolean }) {
  return (
    <span
      data-rider=""
      className={`absolute left-0 top-0 rounded-full bg-current ${RIM} animate-fx-ride motion-reduce:animate-none motion-reduce:hidden`}
      style={{
        width: size, height: size, opacity,
        offsetPath: 'var(--fx-path)', offsetRotate: '0deg',
        animationDuration: `${dur}s`, animationDelay: `${delay}s`, animationDirection: reverse ? 'reverse' : undefined,
      }}
    />
  );
}

/** A head and its trail: smaller, fainter balls that follow the head `lagS` seconds apart each. */
function Comet({ size, dur, delay, trail, lag: lagS, reverse }: { size: number; dur: number; delay: number; trail: ReadonlyArray<readonly [number, number]>; lag: number; reverse?: boolean }) {
  return (
    <>
      {trail.map(([s, o], k) => (
        <Rider key={k} size={s} opacity={o} dur={dur} delay={Math.round((delay + (k + 1) * lagS) * 100) / 100} reverse={reverse} />
      ))}
      <Rider size={size} dur={dur} delay={delay} reverse={reverse} />
    </>
  );
}

const BASE = 'pointer-events-none absolute inset-0 rounded-md';
const DIM = `${BASE} flex items-center justify-center bg-black/30 text-white`;

/** The dots and ring families are drawn where the label is: the label gives way to them (it stays the accessible name). An unknown effect shows dots. */
function givesWay(effect: string, known: boolean): boolean {
  return !known || effect.startsWith('dots') || effect.startsWith('ring');
}

/** The effect layer, absolutely placed over the button: it never takes room in the layout nor catches a click. Negative delays make every loop start already in motion. */
function EffectLayer({ effect }: { effect: ProgressEffect }) {
  switch (effect) {
    case 'dots':
      return (
        <span aria-hidden="true" data-progress-effect={effect} className={`${DIM} gap-1`}>
          {[0, 160, 320].map((delay) => (
            <span key={delay} className="h-1.5 w-1.5 rounded-full bg-current animate-dsl-dot motion-reduce:animate-none" style={{ animationDelay: `${delay}ms` }} />
          ))}
        </span>
      );
    case 'dots-1':
      return (
        <span aria-hidden="true" data-progress-effect={effect} className={`${DIM} gap-1.5`}>
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-2 w-2 rounded-full bg-current animate-fx-bounce motion-reduce:animate-none" style={{ animationDelay: `${-0.9 + i * 0.14}s` }} />
          ))}
        </span>
      );
    case 'dots-2':
      return (
        <span aria-hidden="true" data-progress-effect={effect} className={`${DIM} gap-1`}>
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="h-1.5 w-1.5 rounded-full bg-current animate-fx-wave motion-reduce:animate-none" style={{ animationDelay: `${-1.2 + i * 0.12}s` }} />
          ))}
        </span>
      );
    case 'dots-3':
      return (
        <span aria-hidden="true" data-progress-effect={effect} className={DIM}>
          <span className="relative h-5 w-5 animate-spin motion-reduce:animate-none" style={{ animationDuration: '1.1s' }}>
            <span className="absolute left-1/2 top-0 h-2 w-2 -translate-x-1/2 rounded-full bg-current" />
            <span className="absolute bottom-0.5 left-0.5 h-1.5 w-1.5 rounded-full bg-current opacity-70" />
            <span className="absolute bottom-0.5 right-0.5 h-1 w-1 rounded-full bg-current opacity-40" />
          </span>
        </span>
      );
    case 'ring':
      return (
        <span aria-hidden="true" data-progress-effect={effect} className={DIM}>
          <svg viewBox="0 0 24 24" fill="none" strokeWidth="3" strokeLinecap="round" className="h-4 w-4">
            <circle cx="12" cy="12" r="9" stroke="currentColor" opacity="0.25" />
            <g className="origin-center animate-spin motion-reduce:animate-none">
              <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" />
            </g>
          </svg>
        </span>
      );
    case 'ring-1':
      return (
        <span aria-hidden="true" data-progress-effect={effect} className={DIM}>
          <span
            className="h-5 w-5 rounded-full animate-spin motion-reduce:animate-none"
            style={{
              animationDuration: '0.9s',
              background: 'conic-gradient(from 0deg, transparent 0%, currentColor 100%)',
              mask: 'radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px))',
              WebkitMask: 'radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px))',
            }}
          />
        </span>
      );
    case 'ring-2':
      return (
        <span aria-hidden="true" data-progress-effect={effect} className={DIM}>
          <span className="relative flex h-6 w-6 items-center justify-center">
            <span className="absolute inset-0 rounded-full border-2 border-white/90 border-t-transparent animate-spin motion-reduce:animate-none" style={{ animationDuration: '1.2s' }} />
            <span className="h-3 w-3 rounded-full border-2 border-white/70 border-b-transparent animate-spin motion-reduce:animate-none" style={{ animationDuration: '0.8s', animationDirection: 'reverse' }} />
          </span>
        </span>
      );
    case 'ring-3':
      return (
        <span aria-hidden="true" data-progress-effect={effect} className={DIM}>
          <svg viewBox="0 0 24 24" fill="none" strokeWidth="3" strokeLinecap="round" className="h-5 w-5 animate-spin motion-reduce:animate-none" style={{ animationDuration: '2s' }}>
            <circle cx="12" cy="12" r="9" stroke="currentColor" opacity="0.2" />
            <circle cx="12" cy="12" r="9" pathLength={100} stroke="currentColor" strokeDasharray="30 100" className="animate-fx-dash motion-reduce:animate-none" />
          </svg>
        </span>
      );
    case 'sweep-1':
      return (
        <span aria-hidden="true" data-progress-effect={effect} className={`${BASE} overflow-hidden bg-black/10`}>
          <span
            className="absolute inset-y-0 left-0 w-1/4 animate-fx-gloss motion-reduce:animate-none motion-reduce:hidden"
            style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.55) 50%, transparent)', animationDelay: '-0.4s' }}
          />
        </span>
      );
    case 'sweep-2':
      return (
        <span aria-hidden="true" data-progress-effect={effect} className={`${BASE} overflow-hidden bg-black/15`}>
          <span
            className="absolute inset-y-0 left-0 w-1/3 animate-fx-pingpong blur-[6px] motion-reduce:animate-none motion-reduce:hidden"
            style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.7) 50%, transparent)', animationDelay: '-0.5s' }}
          />
        </span>
      );
    case 'sweep-3':
      return (
        <span aria-hidden="true" data-progress-effect={effect} className={`${BASE} overflow-hidden`}>
          <span
            className="absolute inset-0 origin-left animate-fx-wipe motion-reduce:animate-none"
            style={{ background: 'linear-gradient(90deg, rgba(255,255,255,0.05), rgba(255,255,255,0.28) 80%, rgba(255,255,255,0.7))', animationDelay: '-0.3s' }}
          />
        </span>
      );
    case 'orbit-1':
      return (
        <BorderLight
          effect={effect}
          turn="animate-fx-turn motion-reduce:animate-none"
          gradient={`conic-gradient(from 0deg, transparent 0%, transparent 45%, ${ACCENT} 80%, #fff 100%)`}
        />
      );
    case 'orbit-2':
      return (
        <BorderLight
          effect={effect}
          turn="animate-fx-turn motion-reduce:animate-none"
          gradient={`conic-gradient(from 0deg, transparent 0%, transparent 36%, ${ACCENT} 46%, #fff 50%, transparent 50.1%, transparent 86%, ${ACCENT} 96%, #fff 100%)`}
        />
      );
    case 'orbit-3':
      return (
        <BorderLight
          effect={effect}
          turn="animate-fx-turn-slow motion-reduce:animate-none"
          gradient={`conic-gradient(from 0deg, transparent 0% 70%, #fff 70% 74%, ${ACCENT} 74% 100%)`}
          extra={<span className="absolute inset-0 animate-fx-breathe motion-reduce:hidden" style={{ background: `color-mix(in srgb, ${ACCENT} 45%, transparent)` }} />}
        />
      );
    case 'orbit-2-1':
      return (
        <OutsideLayer effect={effect}>
          <Track inset="-inset-1" radius={8}>
            <Comet size={7} dur={2.6} delay={-0.3} trail={[[5.5, 0.6], [4, 0.4], [3, 0.22]]} lag={0.09} />
            <Comet size={7} dur={2.6} delay={-1.6} trail={[[5.5, 0.6], [4, 0.4], [3, 0.22]]} lag={0.09} />
          </Track>
        </OutsideLayer>
      );
    case 'orbit-2-2':
      return (
        <OutsideLayer effect={effect} ring="visible">
          <Track inset="-inset-0.5" radius={6}>
            <Comet size={5} dur={3} delay={0} trail={[]} lag={0} />
            <Comet size={5} dur={3} delay={-1} trail={[]} lag={0} />
            <Comet size={5} dur={3} delay={-2} trail={[]} lag={0} />
          </Track>
        </OutsideLayer>
      );
    case 'orbit-2-3':
      return (
        <OutsideLayer effect={effect}>
          <Track inset="-inset-1" radius={8}>
            <Comet size={6} dur={1.8} delay={-0.2} trail={[[5, 0.7], [4.5, 0.55], [4, 0.4], [3, 0.28], [2, 0.16]]} lag={0.07} />
            <Comet size={6} dur={1.8} delay={-1.1} trail={[[5, 0.7], [4.5, 0.55], [4, 0.4], [3, 0.28], [2, 0.16]]} lag={0.07} reverse />
          </Track>
        </OutsideLayer>
      );
    case 'orbit-2-4':
      return (
        <OutsideLayer effect={effect}>
          <Track inset="-inset-0.5" radius={6} swing>
            <Comet size={6} dur={2.8} delay={-0.4} trail={[[4.5, 0.5], [3, 0.28]]} lag={0.1} />
            <Comet size={6} dur={2.8} delay={-1.8} trail={[[4.5, 0.5], [3, 0.28]]} lag={0.1} />
          </Track>
        </OutsideLayer>
      );
    case 'orbit-2-5':
      return (
        <OutsideLayer effect={effect}>
          <span className="absolute inset-0 rounded animate-fx-halo motion-reduce:animate-none motion-reduce:hidden" />
          <Track inset="-inset-0.5" radius={6}>
            <Comet size={4} dur={1.6} delay={-0.2} trail={[[3, 0.5], [2, 0.3]]} lag={0.08} />
            <Comet size={4} dur={1.6} delay={-1} trail={[[3, 0.5], [2, 0.3]]} lag={0.08} />
          </Track>
        </OutsideLayer>
      );
    case 'sparkle-1':
    case 'sparkle-2':
    case 'sparkle-3':
    case 'sparkle-4':
    case 'sparkle-5':
    case 'sparkle-6':
    case 'sparkle-7':
    case 'sparkle-8':
    case 'sparkle-9':
    case 'sparkle-10':
      return (
        <OutsideLayer effect={effect}>
          {SPARKLE_PARTICLES[effect].map((p, i) => (
            <Particle key={i} p={p} />
          ))}
        </OutsideLayer>
      );
  }
}

/**
 * An ActionButton whose wait effect is drawn by a wrapper over the button, not inside it.
 *
 * @fork
 * @upstream ProgressActionButton
 * @lacks an effect drawn by a wrapper; dsl-ui draws its effects inside the button
 * @considered ActionButton, ButtonAction
 * @dsl-view-candidate status: incubating (new, wrapper effect families with icon handling, not proposed)
 * @registryCategory atomic
 * @registryTags button action progress
 */
export function ProgressActionButton({ action, label, effect = 'dots', busyIcon = 'keep', onAction, actionPending, ...rest }: ProgressActionButtonProps) {
  const [pending, setPending] = React.useState(false);
  const wrapperRef = React.useRef<HTMLSpanElement>(null);

  const known = isProgressEffect(effect);
  React.useEffect(() => {
    if (!known) {
      reportAuthoringMistake(`[ProgressActionButton] "${label}": unknown effect "${String(effect)}", showing dots. Known effects: ${PROGRESS_EFFECTS.join(', ')}.`);
    }
  }, [known, effect, label]);

  const knownIcon = isBusyIcon(busyIcon);
  React.useEffect(() => {
    if (!knownIcon) {
      reportAuthoringMistake(`[ProgressActionButton] "${label}": unknown busyIcon "${String(busyIcon)}", keeping the icon. Known values: ${BUSY_ICONS.join(', ')}.`);
    }
  }, [knownIcon, busyIcon, label]);

  // The local flag covers the click render itself; the page flag covers a run started elsewhere.
  const run: ProgressActionButtonProps['onAction'] = onAction
    ? async (name, params, options) => {
        setPending(true);
        try {
          await onAction(name, params, options);
        } finally {
          setPending(false);
        }
      }
    : undefined;
  const busy = pending || actionPending?.[action] === true;

  // The loader is the icon slot itself, turned: same element, same size classes, so the button keeps its size. Only a button that has an icon is concerned.
  const loader = busy && busyIcon === 'loader' && Boolean(rest.icon);
  React.useLayoutEffect(() => {
    if (!loader) return undefined;
    const icon = wrapperRef.current?.querySelector('button > svg');
    if (!icon) return undefined;
    icon.classList.add(...SPIN_CLASSES);
    return () => icon.classList.remove(...SPIN_CLASSES);
  }, [loader]);

  return (
    <span ref={wrapperRef} className={busy && givesWay(effect, known) ? 'relative inline-flex [&>button]:text-transparent' : 'relative inline-flex'}>
      <ActionButton {...rest} icon={loader ? LOADER_ICON : rest.icon} action={action} label={label} onAction={run} actionPending={actionPending} loadingStyle="none" />
      {busy ? <EffectLayer effect={known ? effect : 'dots'} /> : null}
    </span>
  );
}
