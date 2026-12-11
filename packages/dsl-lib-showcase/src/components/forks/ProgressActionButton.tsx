import React from 'react';
import { ActionButton, reportAuthoringMistake } from '@wadeck-app/dsl-ui';

export const PROGRESS_EFFECTS = [
  'dots', 'dots-1', 'dots-2', 'dots-3',
  'ring', 'ring-1', 'ring-2', 'ring-3',
  'sweep-1', 'sweep-2', 'sweep-3',
  'orbit-1', 'orbit-2', 'orbit-3',
  'sparkle-1', 'sparkle-2', 'sparkle-3',
] as const;
export type ProgressEffect = (typeof PROGRESS_EFFECTS)[number];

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
   * sparkle-1 (stars twinkling at the corners), sparkle-2 (particles rising from the button), sparkle-3 (glints lighting up along the top and bottom edges).
   * An unknown value is reported and shows dots.
   * @default 'dots'
   */
  effect?: ProgressEffect;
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

function isProgressEffect(value: unknown): value is ProgressEffect {
  return (PROGRESS_EFFECTS as readonly unknown[]).includes(value);
}

type Vars = React.CSSProperties & Record<`--${string}`, string>;

// Accent of the lights: the theme's solid primary, readable on the page behind an outline button; the heads are white, readable on a filled one.
const ACCENT = 'var(--color-primary-solid)';
const GOLD = '#fbbf24';

/** Four-point star, the glyph of the sparkle family. */
const STAR_PATH = 'M12 0C12 7 17 12 24 12C17 12 12 17 12 24C12 17 7 12 0 12C7 12 12 7 12 0Z';
function Star({ className, style, fill = GOLD }: { className?: string; style?: React.CSSProperties; fill?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} style={style}>
      <path d={STAR_PATH} fill={fill} />
    </svg>
  );
}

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
    case 'sparkle-1': {
      // Corner, size, delay (s) of each star.
      const stars = [
        ['-left-1.5 -top-1.5', 'h-3.5 w-3.5', -0.1],
        ['-right-1.5 -top-1', 'h-2.5 w-2.5', -0.7],
        ['-bottom-1.5 -right-1', 'h-3.5 w-3.5', -1.2],
        ['-bottom-1 -left-1', 'h-2.5 w-2.5', -0.45],
      ] as const;
      return (
        <span aria-hidden="true" data-progress-effect={effect} className={BASE}>
          {stars.map(([pos, size, delay]) => (
            <Star key={pos} className={`absolute ${pos} ${size} animate-fx-twinkle motion-reduce:animate-none motion-reduce:opacity-80`} style={{ animationDelay: `${delay}s`, filter: 'drop-shadow(0 0 2px rgba(0,0,0,0.35))' }} />
          ))}
        </span>
      );
    }
    case 'sparkle-2': {
      // Left position, sideways drift, delay (s) of each particle.
      const particles = [
        ['12%', '-4px', -0.1],
        ['26%', '5px', -0.9],
        ['40%', '-3px', -0.5],
        ['55%', '4px', -1.3],
        ['70%', '-5px', -0.3],
        ['86%', '3px', -1.1],
      ] as const;
      return (
        <span aria-hidden="true" data-progress-effect={effect} className={BASE}>
          {particles.map(([left, dx, delay], i) => (
            <span
              key={left}
              className={`absolute bottom-1 rounded-full animate-fx-rise motion-reduce:animate-none motion-reduce:opacity-70 ${i % 2 ? 'h-1 w-1 bg-white' : 'h-1.5 w-1.5 bg-amber-300'}`}
              style={{ left, animationDelay: `${delay}s`, '--fx-dx': dx, boxShadow: '0 0 4px 1px rgba(251,191,36,0.7)' } as Vars}
            />
          ))}
        </span>
      );
    }
    case 'sparkle-3': {
      // Position along the edge, which edge, delay (s): the glints light up one after the other from left to right.
      const glints = [
        ['8%', 'top', 0],
        ['30%', 'bottom', 0.3],
        ['50%', 'top', 0.6],
        ['70%', 'bottom', 0.9],
        ['92%', 'top', 1.2],
      ] as const;
      return (
        <span aria-hidden="true" data-progress-effect={effect} className={BASE}>
          {glints.map(([left, edge, delay]) => (
            <Star
              key={left}
              fill="#fff"
              className={`absolute h-3 w-3 -translate-x-1/2 ${edge === 'top' ? '-top-1.5' : '-bottom-1.5'} animate-fx-glint motion-reduce:animate-none motion-reduce:opacity-70`}
              style={{ left, animationDelay: `${delay - 1.8}s`, filter: `drop-shadow(0 0 2px ${ACCENT}) drop-shadow(0 0 3px ${ACCENT})` }}
            />
          ))}
        </span>
      );
    }
  }
}

/**
 * An ActionButton whose wait effect is drawn by a wrapper over the button, not inside it.
 *
 * @fork
 * @upstream ProgressActionButton
 * @lacks an effect drawn by a wrapper; dsl-ui draws its effects inside the button
 * @considered ActionButton, ButtonAction
 * @dsl-view-candidate status: incubating (new, four effect families, not proposed)
 * @registryCategory atomic
 * @registryTags button action progress
 */
export function ProgressActionButton({ action, label, effect = 'dots', onAction, actionPending, ...rest }: ProgressActionButtonProps) {
  const [pending, setPending] = React.useState(false);

  const known = isProgressEffect(effect);
  React.useEffect(() => {
    if (!known) {
      reportAuthoringMistake(`[ProgressActionButton] "${label}": unknown effect "${String(effect)}", showing dots. Known effects: ${PROGRESS_EFFECTS.join(', ')}.`);
    }
  }, [known, effect, label]);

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

  return (
    <span className={busy && givesWay(effect, known) ? 'relative inline-flex [&>button]:text-transparent' : 'relative inline-flex'}>
      <ActionButton {...rest} action={action} label={label} onAction={run} actionPending={actionPending} loadingStyle="none" />
      {busy ? <EffectLayer effect={known ? effect : 'dots'} /> : null}
    </span>
  );
}
