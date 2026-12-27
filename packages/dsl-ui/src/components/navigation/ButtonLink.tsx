import React from 'react';

import { buttonClasses } from '../controls/buttons/_Button.js';
import { renderIconProp } from '../display/icons/renderIconProp.js';
import { Tooltip } from '../overlay/Tooltip.js';
import { AppLink } from './AppLink.js';
import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';

export interface ButtonLinkProps {
	/** Route to navigate to. */
	to: string;
	label: string;
	/** Leading icon: a name (the list of `Badge` and `Section`) from a DSL page, or an element from React. @iconProp */
	icon?: React.ReactNode;
	/**
	 * `link` is a text link for running text ("<job-1>: problem text", a "Details" at the end of a status box): the look of a `ButtonAction` `link`
	 * (primary text, no padding or border), inline, the size of the text around it. `size` is ignored for it.
	 */
	variant?: 'primary' | 'secondary' | 'danger' | 'danger-outline' | 'neutral' | 'success' | 'link';
	/** Not used by the `link` variant, which takes the size of the surrounding text. */
	size?: 'sm' | 'md';
	/**
	 * Only for the `link` variant: `always` (default here: colour alone does not mark a link in running text) underlines at rest,
	 * `hover` underlines on hover only, as a `ButtonAction` `link` does.
	 */
	underline?: 'hover' | 'always';
	/** Turns the link off: it is drawn as an off button, has no destination and takes no focus. */
	disabled?: boolean;
	/** Why the link is off; shown in its tooltip while it is. */
	disabledReason?: string;
}

/**
 * Navigation that looks like a button.
 *
 * Fills the gap that made consumers hand-roll one: a "View logs" or "Edit" action is a
 * navigation, so it must be an anchor for middle-click and copy-link to work, but it reads
 * as a button beside the real buttons. With no supported form for that, one app grew three
 * identical copies of a `px-3 py-2 ... rounded-md border` string, which then sat in the same
 * row as a `px-4 py-2 ... rounded` ButtonAction at a different width and corner radius.
 *
 * Geometry comes from buttonClasses, so this cannot drift from Button by construction.
 * Router-aware through AppLink: a router link inside a router, a plain anchor outside one
 * (a widget can be mounted without a router).
 * Never wrap a Button in a link instead: nesting a button inside an anchor is invalid HTML
 * and gives two focus stops for one action.
 *
 * @registryCategory atomic
 * @registryTags link navigation button action-bar-item
 */
export function ButtonLink({ to, label, icon, variant = 'secondary', size = 'md', underline = 'always', disabled = false, disabledReason }: ButtonLinkProps) {
	const classes = variant === 'link' ? buttonClasses('link', 'none', '', underline) : buttonClasses(variant, size);
	if (disabled) {
		if (!disabledReason) {
			reportAuthoringMistake(`[ButtonLink] "${label}" is off without a disabledReason: the user cannot tell why.`);
		}
		// An anchor cannot be turned off: without a destination it is a span announced as disabled.
		const off = (
			<span aria-disabled="true" className={`${classes} cursor-not-allowed opacity-50`}>
				{renderIconProp(icon, `ButtonLink "${label}"`)}
				{label}
			</span>
		);
		return disabledReason ? <Tooltip content={disabledReason}>{off}</Tooltip> : off;
	}
	return (
		<AppLink href={to} className={classes}>
			{renderIconProp(icon, `ButtonLink "${label}"`)}
			{label}
		</AppLink>
	);
}
