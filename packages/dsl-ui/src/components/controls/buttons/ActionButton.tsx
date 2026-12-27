import React from 'react';

import { iconByName } from '@dsl-ui/components/display/icons/iconByName.js';
import { Button } from './_Button.js';
import { reportAuthoringError, reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { getErrorMessage } from '@dsl-ui/utils/errors.js';

export interface ActionButtonProps {
	/**
	 * Name of the `$actions` entry this button runs. The entry owns the request (`url`), `confirm`, `reloadSources`,
	 * `successMessage`, `errorPrefix` and `notify`: the button behaves exactly like a table row action.
	 * An unknown name is reported with the names the page does have, and no request is sent.
	 */
	action: string;
	/** Visible text. With `iconOnly` it stays the accessible name and the tooltip. */
	label: string;
	/**
	 * Values for the `{placeholders}` of the action url, e.g. `params: { name: $sources.event.name }` fills
	 * `POST /events/{name}/push-test`. Filled like a row action fills them from a row (percent-encoded; a placeholder
	 * with no value stops before any request and is reported through the notifier).
	 * @resolveDeep
	 */
	params?: Record<string, unknown>;
	/**
	 * JSON body of the request, e.g. `body: { payload: $vars.payload }` to send page state. Each value may be an
	 * expression. Unset: no body (a table row action sends none either).
	 * @resolveDeep
	 */
	body?: Record<string, unknown>;
	/** An icon name from the YAML icon vocabulary (e.g. `rocket`); an unknown name is reported once. @iconProp */
	icon?: string;
	/** Show only the icon (needs `icon`); `label` remains the accessible name and the tooltip. */
	iconOnly?: boolean;
	/** `link`: drawn as a link (text colour, underlined on hover), for a click that runs the action but must read as a link ("Open the extensions page"). */
	variant?: 'primary' | 'secondary' | 'danger' | 'danger-outline' | 'success' | 'neutral' | 'ghost' | 'link';
	/** Only with `variant: link`: `always` underlines the text at rest (hover only by default). */
	underline?: 'hover' | 'always';
	/** Geometry belongs to the design system: callers pick a size, never a padding. */
	size?: 'xs' | 'sm' | 'md';
	/** Inside a bar that owns the button size, keeps `size` and says why (without a reason the bar wins and the author is told). */
	sizeOverrideReason?: string;
	/** The accessible name when it must say more than the visible `label` (repeated row actions). An icon-only button is named by `label`. */
	ariaLabel?: string;
	/** Keeps the button disabled (e.g. `disabled: $vars.noSelection`). It is enabled by default. */
	disabled?: boolean;
	/** Why the button is disabled; shown as a tooltip while it is. */
	disabledReason?: string;
	/**
	 * Runs an action of the page's `$actions` (the handler a table row action uses). Defaults to the page's
	 * `ctx.onAction`, so a page needs no wiring.
	 * @ctxDefault
	 */
	onAction?: (action: string, params: Record<string, unknown>, options?: { body?: Record<string, unknown> }) => Promise<void> | void;
	/**
	 * Actions currently running, by action name. Defaults to the page's `$ctx.$actionPending`: while this button's
	 * action runs, it is disabled and busy (the flag is per action name, so two buttons of one action share it).
	 * @ctxDefault $actionPending
	 */
	actionPending?: Record<string, boolean>;
	/**
	 * How the wait is shown while the action runs: orbit (default: a lit ring turning just outside the border) or none (no effect, for a wrapper that draws its own).
	 * The button keeps the size it has at rest and keeps its icon and label.
	 * @default 'orbit'
	 */
	loadingStyle?: 'orbit' | 'none';
}

/**
 * A page-level button that runs a `$actions` entry, outside any table row or form.
 *
 * @registryCategory atomic
 * @registryTags button action action-bar-item
 */
export function ActionButton({
	action,
	label,
	params,
	body,
	icon,
	iconOnly = false,
	variant = 'primary',
	underline,
	size,
	sizeOverrideReason,
	ariaLabel,
	disabled,
	disabledReason,
	onAction,
	actionPending,
	loadingStyle,
}: ActionButtonProps) {
	const [pending, setPending] = React.useState(false);

	const unwired = !onAction;
	React.useEffect(() => {
		if (unwired) {
			reportAuthoringError(
				`[ActionButton] "${label}" cannot run action "${action}": render it inside a GenericPageRunner (it provides onAction) or pass onAction.`
			);
		}
	}, [unwired, label, action]);

	const iconOnlyWithoutIcon = iconOnly && !icon;
	React.useEffect(() => {
		if (iconOnlyWithoutIcon) {
			reportAuthoringMistake(`[ActionButton] "${label}": iconOnly needs an icon name, showing the label instead.`, console.error);
		}
	}, [iconOnlyWithoutIcon, label]);

	const handleClick = () => {
		if (!onAction || pending) {
			return;
		}
		setPending(true);
		// The page runner reports its own failures through the notifier; this only guards a host handler that rejects.
		void Promise.resolve(onAction(action, params ?? {}, body ? { body } : undefined))
			.catch((error: unknown) => {
				console.error(`[ActionButton] action "${action}" failed: ${getErrorMessage(error)}`);
			})
			.finally(() => setPending(false));
	};

	const busy = pending || actionPending?.[action] === true;
	const showOnlyIcon = iconOnly && Boolean(icon);
	// The icon stays while busy (the ring is drawn outside the border), so the button keeps its size.
	const iconElement = icon ? iconByName(icon, 'ActionButton.icon') : null;
	const resolvedSize = showOnlyIcon ? (size === 'xs' ? 'icon-xs' : size === 'sm' ? 'icon-sm' : 'icon') : size;

	return (
		<Button
			variant={variant}
			underline={underline}
			size={resolvedSize}
			sizeOverrideReason={sizeOverrideReason}
			onClick={handleClick}
			disabled={disabled || unwired}
			disabledReason={unwired ? 'Not rendered inside a page: there is no action to run' : disabledReason}
			loading={busy}
			loadingStyle={loadingStyle}
			aria-busy={busy || undefined}
			aria-label={showOnlyIcon ? label : ariaLabel}
			title={showOnlyIcon ? label : undefined}
		>
			{iconElement}
			{showOnlyIcon ? null : label}
		</Button>
	);
}
