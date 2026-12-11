import React from 'react';
import { ActionButton, reportAuthoringMistake } from '@wadeck-app/dsl-ui';

export const PROGRESS_EFFECTS = ['dots', 'bar', 'ring'] as const;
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
   * What is drawn over the button while the action runs: dots (three waving dots), bar (a line sliding along the bottom edge), ring (a spinning ring).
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

const DOT_DELAYS = ['0ms', '160ms', '320ms'] as const;

function isProgressEffect(value: unknown): value is ProgressEffect {
  return (PROGRESS_EFFECTS as readonly unknown[]).includes(value);
}

/** The effect layer, absolutely placed over the button: it never takes room in the layout nor catches a click. */
function EffectLayer({ effect }: { effect: ProgressEffect }) {
  const base = 'pointer-events-none absolute inset-0 rounded-md';
  switch (effect) {
    case 'bar':
      return (
        <span aria-hidden="true" data-progress-effect="bar" className={`${base} overflow-hidden`}>
          <span className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden">
            <span className="block h-full w-2/5 animate-dsl-bar rounded-full bg-primary motion-reduce:hidden" />
          </span>
        </span>
      );
    case 'ring':
      return (
        <span aria-hidden="true" data-progress-effect="ring" className={`${base} flex items-center justify-center bg-black/30 text-white`}>
          <svg viewBox="0 0 24 24" fill="none" strokeWidth="3" strokeLinecap="round" className="h-4 w-4 animate-dsl-ring-in motion-reduce:animate-none">
            <circle cx="12" cy="12" r="9" stroke="currentColor" opacity="0.25" />
            <g className="origin-center animate-spin motion-reduce:animate-none">
              <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" />
            </g>
          </svg>
        </span>
      );
    case 'dots':
      return (
        <span aria-hidden="true" data-progress-effect="dots" className={`${base} flex items-center justify-center gap-1 bg-black/30 text-white`}>
          {DOT_DELAYS.map((delay) => (
            <span key={delay} className="h-1.5 w-1.5 rounded-full bg-current animate-dsl-dot motion-reduce:animate-none" style={{ animationDelay: delay }} />
          ))}
        </span>
      );
  }
}

/**
 * An ActionButton whose wait effect is drawn by a wrapper over the button, not inside it.
 *
 * @fork
 * @upstream ActionButton
 * @lacks an effect drawn by a wrapper; dsl-ui draws its effects inside the button
 * @considered ActionButton loadingStyle
 * @dsl-view-candidate status: incubating (new, one effect set, not proposed)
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
    <span className="relative inline-flex">
      <ActionButton {...rest} action={action} label={label} onAction={run} actionPending={actionPending} loadingStyle="none" />
      {busy ? <EffectLayer effect={known ? effect : 'dots'} /> : null}
    </span>
  );
}
