import React from 'react';
import { ActionButton, reportAuthoringMistake } from '@wadeck-app/dsl-ui';
import { ACCENT, BUTTON_RADIUS, comets, FAINT_RING, INK_HEAD } from './orbitGradients.js';
import { LegacyEffect } from './ProgressEffectsLegacy.js';
import { type Fly, type Shape, type Spec, SPARKLE_PARTICLES } from './sparkleSpecs.js';

export const PROGRESS_EFFECTS = [
  'dots', 'dots-1', 'dots-2', 'dots-3',
  'ring', 'ring-1', 'ring-2', 'ring-3',
  'sweep-1', 'sweep-2', 'sweep-3',
  'orbit-1', 'orbit-2', 'orbit-3',
  'orbit-2-1', 'orbit-2-2', 'orbit-2-3', 'orbit-2-4', 'orbit-2-5',
  'orbit-2a', 'orbit-2b', 'orbit-2c', 'orbit-2d', 'orbit-2e', 'orbit-2f', 'orbit-2g', 'orbit-2h', 'orbit-2i', 'orbit-2j',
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
   * orbit-2a to orbit-2e stay on the button's own border (the light of orbit-2): 2a (a thick 3px border), 2b (fast, short tails), 2c (three comets), 2d (two long tails over a faint ring), 2e (heads in the page ink instead of white);
   * orbit-2f to orbit-2j ride JUST OUTSIDE the button border, touching it, so the trail shows on a filled and on an outline button alike: 2f (2px, two comets), 2g (3px, long slow tails), 2h (2px with a soft glow), 2i (outside and inside, turning in opposite ways), 2j (three comets over a faint ring);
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
function BorderLight({
  effect, gradient, turn, extra, width = 2, outside = false, seconds, reverse = false, glow = false,
}: {
  effect: ProgressEffect; gradient: string; turn: string; extra?: React.ReactNode;
  /** Thickness of the lit ring, in px. */
  width?: number;
  /** The ring sits just outside the button border (touching it) instead of on it. */
  outside?: boolean;
  /** One turn lasts this many seconds (default: the duration of the turn class). */
  seconds?: number;
  reverse?: boolean;
  /** A soft glow of the accent around the ring. */
  glow?: boolean;
}) {
  const place: React.CSSProperties = outside ? { top: -width, right: -width, bottom: -width, left: -width, borderRadius: BUTTON_RADIUS + width } : {};
  const spin: React.CSSProperties = { ...(seconds === undefined ? {} : { animationDuration: `${seconds}s` }), ...(reverse ? { animationDirection: 'reverse' } : {}) };
  const ring = (
    <span aria-hidden="true" data-progress-effect={glow ? undefined : effect} className={`${BASE} overflow-hidden`} style={{ ...BORDER_ONLY, padding: width, ...place }}>
      {extra}
      <span className={`absolute left-1/2 top-1/2 aspect-square w-[260%] ${turn} motion-reduce:hidden`} style={{ background: gradient, ...spin }} />
      <span className="absolute inset-0 hidden motion-reduce:block" style={{ background: `color-mix(in srgb, ${ACCENT} 55%, white)` }} />
    </span>
  );
  // The mask would cut a glow drawn by the ring itself: the glow is a filter on a parent of the ring.
  return glow ? (
    <span aria-hidden="true" data-progress-effect={effect} className="pointer-events-none absolute inset-0" style={{ filter: `drop-shadow(0 0 3px ${ACCENT})` }}>
      {ring}
    </span>
  ) : ring;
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

/** The dots and ring families are drawn where the label is: the label gives way to them (it stays the accessible name). An unknown effect shows dots. */
function givesWay(effect: string, known: boolean): boolean {
  return !known || effect.startsWith('dots') || effect.startsWith('ring');
}

/** The effect layer, absolutely placed over the button: it never takes room in the layout nor catches a click. Negative delays make every loop start already in motion. */
function EffectLayer({ effect }: { effect: ProgressEffect }) {
  switch (effect) {
    case 'dots':
    case 'dots-1':
    case 'dots-2':
    case 'dots-3':
    case 'ring':
    case 'ring-1':
    case 'ring-2':
    case 'ring-3':
    case 'sweep-1':
    case 'sweep-2':
    case 'sweep-3':
      return <LegacyEffect effect={effect} />;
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
    case 'orbit-2a':
      return <BorderLight effect={effect} turn="animate-fx-turn motion-reduce:animate-none" width={3} gradient={comets(2, 14, '#fff')} />;
    case 'orbit-2b':
      return <BorderLight effect={effect} turn="animate-fx-turn motion-reduce:animate-none" seconds={0.9} gradient={comets(2, 9, '#fff')} />;
    case 'orbit-2c':
      return <BorderLight effect={effect} turn="animate-fx-turn motion-reduce:animate-none" gradient={comets(3, 12, '#fff')} />;
    case 'orbit-2d':
      return (
        <BorderLight
          effect={effect}
          turn="animate-fx-turn motion-reduce:animate-none"
          gradient={comets(2, 24, '#fff')}
          extra={<span className="absolute inset-0" style={{ background: FAINT_RING }} />}
        />
      );
    case 'orbit-2e':
      return <BorderLight effect={effect} turn="animate-fx-turn motion-reduce:animate-none" gradient={comets(2, 14, INK_HEAD)} />;
    case 'orbit-2f':
      return <BorderLight effect={effect} turn="animate-fx-turn motion-reduce:animate-none" outside gradient={comets(2, 14, INK_HEAD)} />;
    case 'orbit-2g':
      return <BorderLight effect={effect} turn="animate-fx-turn motion-reduce:animate-none" outside width={3} seconds={2.2} gradient={comets(2, 24, INK_HEAD)} />;
    case 'orbit-2h':
      return <BorderLight effect={effect} turn="animate-fx-turn motion-reduce:animate-none" outside glow gradient={comets(2, 14, INK_HEAD)} />;
    case 'orbit-2i':
      return (
        <>
          <BorderLight effect={effect} turn="animate-fx-turn motion-reduce:animate-none" outside gradient={comets(2, 14, INK_HEAD)} />
          <BorderLight effect={effect} turn="animate-fx-turn motion-reduce:animate-none" reverse gradient={comets(2, 14, '#fff')} />
        </>
      );
    case 'orbit-2j':
      return (
        <BorderLight
          effect={effect}
          turn="animate-fx-turn motion-reduce:animate-none"
          outside
          gradient={comets(3, 12, INK_HEAD)}
          extra={<span className="absolute inset-0" style={{ background: FAINT_RING }} />}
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
