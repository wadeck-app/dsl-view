import React from 'react';

import { validatedDataAttributes } from '@dsl-ui/utils/stack/dataAttributes.js';
import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { textOf } from '@dsl-ui/utils/stack/stackSemantics.js';

import { renderIconProp } from '@dsl-ui/components/display/icons/renderIconProp.js';
import { Button } from './_Button.js';
import { buttonRef, countBadgeNode, countToDraw, expandedAttribute, fullWidthOption, popupAttribute, reportIconOnlyExtra, trailingIconNode } from './buttonExtras.js';

export interface ButtonActionProps {
	label: string;
	/** `ghost` (muted text, no fill, a hover tint) and `link` are the quiet ones: list rows, disclosure headers, footers. `neutral` is a soft grey fill. */
	variant?: 'primary' | 'secondary' | 'neutral' | 'danger' | 'danger-outline' | 'success' | 'ghost' | 'link';
	/**
	 * Leading icon. Kept while `loading` (the wait effect is drawn over the button, which keeps its size).
	 *
	 * Without this a caller needing an icon had to hand-roll the whole button, since the
	 * base Button is internal - and the copy then carried its own padding and font size,
	 * which is how a row of actions ended up with buttons of three different heights.
	 *
	 * A DSL page writes an icon name (the list of `Badge` and `Section`); a React caller may pass an element.
	 *
	 * @iconProp
	 */
	icon?: React.ReactNode;
	/**
	 * Show only the icon (needs `icon`), in the square icon geometry of `size`. `label` stays the accessible name (or `ariaLabel`, when it must say more)
	 * and the tooltip. For row actions such as Allow / Dismiss that would otherwise squeeze the text columns of a table.
	 */
	iconOnly?: boolean;
	/** Geometry belongs to the design system; callers pick a size, never a padding. */
	size?: 'xs' | 'sm' | 'md';
	/** Inside a bar that owns the button size, keeps `size` and says why (without a reason the bar wins and the author is told). */
	sizeOverrideReason?: string;
	/**
	 * The accessible name when it must say more than the visible `label`: repeated row actions ("Allow <command>"). Named `ariaLabel`
	 * because the entries generator skips `aria-*` props, so the DOM spelling would be unreachable from a DSL page.
	 */
	ariaLabel?: string;
	/**
	 * What the button does, shown by the dsl-ui tooltip on hover and keyboard focus and read as its description. Only while the button is on:
	 * `disabledReason` takes the place while it is off. With `iconOnly` it replaces the label as the tooltip text (the label stays the accessible name).
	 * An empty or non-text value is reported and ignored.
	 */
	tooltip?: string;
	onClick?: () => void;
	disabled?: boolean;
	disabledReason?: string;
	loading?: boolean;
	type?: 'button' | 'submit';
	/**
	 * Id of the <form> this button submits (HTML `form` attribute), for a button that sits outside it, such as the footer of a
	 * Dialog. Only meaningful with `type="submit"`: with the default `type="button"` it does nothing, and says so in the console.
	 */
	form?: string;
	/** For a button that opens or closes something (a disclosure, a menu): whether it is open. Sets aria-expanded. */
	ariaExpanded?: boolean;
	/** The button names where the user is now (the last crumb of a path bar, the open page of a nav): `'page'` sets aria-current="page", `true` aria-current="true". Nothing is written when it is left out or false. */
	current?: boolean | 'page';
	/** Id of what the button opens or closes (aria-controls). */
	ariaControls?: string;
	/** Only with `variant: link`: `always` underlines the text at rest (it underlines on hover only by default). */
	underline?: 'hover' | 'always';
	/** In a Dialog or Drawer: this button takes the focus when it opens (the safe choice of a confirmation), instead of the first control. */
	autoFocus?: boolean;
	/** Id of the element that describes the button. A `Tooltip` around the button sets it itself; set it only to point at your own description. */
	'aria-describedby'?: string;
	/** The button element, for a host that focuses it or anchors something to it (a menu). A ref object or a callback, code only: anything else is reported and ignored. */
	elementRef?: React.Ref<HTMLButtonElement>;
	/** What the button opens: writes `aria-haspopup` (`menu`, `dialog`, `listbox`, `tree` or `grid`). Pair it with `ariaExpanded`. An unknown value is reported and nothing is written. */
	popup?: 'menu' | 'dialog' | 'listbox' | 'tree' | 'grid';
	/**
	 * A small icon after the label, hidden from assistive technology: a disclosure chevron or a sort direction (`arrow-up-down` unsorted, `arrow-up` / `arrow-down` sorted).
	 * Purely visual: it writes no `aria-sort` (the column header that holds the button owns it). Not drawn with `iconOnly` (reported). An unknown name is reported.
	 *
	 * @iconProp
	 */
	trailingIcon?: 'chevron-down' | 'chevron-up' | 'arrow-up' | 'arrow-down' | 'arrow-up-down';
	/** A whole number after the label, drawn as a small badge and appended to the accessible name ("<label>, <count>"). Nothing is drawn for 0; not drawn with `iconOnly` (reported); anything but a whole number, 0 or more, is reported. */
	count?: number;
	/** The button fills the width of its container (a list row, a menu entry), and so does its tooltip wrapper. Anything but true or false is reported. */
	fullWidth?: boolean;
	/** `data-*` attributes written on the button (`{ kind: 'sort' }` gives `data-kind="sort"`), for a host that finds it again. Keys are lowercase words joined by dashes; values are text, numbers or booleans; others are reported and dropped. */
	data?: Record<string, string | number | boolean>;
}

/**
 * @registryCategory atomic
 * @registryTags button action
 */
export function ButtonAction({ label, variant = 'primary', icon, iconOnly = false, size, onClick, disabled, disabledReason, loading, type = 'button', form, ariaLabel, tooltip, ariaExpanded, ariaControls, current, underline, autoFocus, sizeOverrideReason, 'aria-describedby': describedBy, elementRef, popup, trailingIcon, count, data, fullWidth }: ButtonActionProps) {
	const wide = fullWidthOption('ButtonAction', fullWidth);
	if (form !== undefined && type !== 'submit') {
		reportAuthoringMistake(`[ButtonAction] "${label}" has form="${form}" but type="${type}": only a submit button submits a form. Set type="submit".`);
	}
	const tooltipInvalid = tooltip !== undefined && tooltip !== null && (typeof tooltip !== 'string' || tooltip.trim() === '');
	if (tooltipInvalid) {
		reportAuthoringMistake(`[ButtonAction] "${label}": tooltip must be a non-empty text (received ${typeof tooltip === 'string' ? 'an empty string' : typeof tooltip}): ignored.`);
	}
	const tip = typeof tooltip === 'string' && tooltip.trim() !== '' ? tooltip : undefined;
	const iconOnlyWithoutIcon = iconOnly && !icon;
	React.useEffect(() => {
		if (iconOnlyWithoutIcon) {
			reportAuthoringMistake(`[ButtonAction] "${label}": iconOnly needs an icon, showing the label instead.`, console.error);
		}
	}, [iconOnlyWithoutIcon, label]);
	const showOnlyIcon = iconOnly && Boolean(icon);
	const popupValue = popupAttribute('ButtonAction', popup);
	const hasTrailing = trailingIcon !== undefined && trailingIcon !== null;
	const counted = countToDraw('ButtonAction', count);
	React.useEffect(() => {
		if (showOnlyIcon && hasTrailing) {
			reportIconOnlyExtra('ButtonAction', label, 'trailingIcon');
		}
		if (showOnlyIcon && counted !== undefined) {
			reportIconOnlyExtra('ButtonAction', label, 'count');
		}
	}, [showOnlyIcon, hasTrailing, counted, label]);
	const trailing = showOnlyIcon ? undefined : trailingIconNode('ButtonAction', trailingIcon, 'h-4 w-4');
	const drawnCount = showOnlyIcon ? undefined : counted;
	const name = drawnCount !== undefined ? `${ariaLabel ?? label}, ${drawnCount}` : undefined;
	const resolvedSize = showOnlyIcon ? (size === 'xs' ? 'icon-xs' : size === 'sm' ? 'icon-sm' : 'icon') : size;
	return (
		<Button
			variant={variant}
			size={resolvedSize}
			sizeOverrideReason={sizeOverrideReason}
			onClick={onClick}
			disabled={disabled}
			disabledReason={disabledReason}
			loading={loading}
			type={type}
			form={form}
			aria-label={name ?? (showOnlyIcon ? (ariaLabel ?? label) : ariaLabel)}
			title={tip ?? (showOnlyIcon ? label : undefined)}
			aria-expanded={expandedAttribute('ButtonAction', ariaExpanded)}
			aria-current={current === 'page' ? 'page' : current === true ? 'true' : undefined}
			aria-controls={textOf('ButtonAction', 'ariaControls', ariaControls)}
			aria-haspopup={popupValue}
			ref={buttonRef('ButtonAction', elementRef)}
			{...validatedDataAttributes('ButtonAction', data)}
			aria-describedby={describedBy}
			className={wide ? 'w-full' : undefined}
			tooltipClassName={wide ? 'w-full' : undefined}
			underline={underline}
			// Read by the focus handling of Dialog and Drawer (focusInitialIn), not React autoFocus: the dialog mounts before it can move focus.
			data-autofocus={autoFocus ? '' : undefined}
		>
			{icon && renderIconProp(icon, `ButtonAction "${label}"`)}
			{showOnlyIcon ? null : label}
			{trailing}
			{drawnCount !== undefined && countBadgeNode(drawnCount)}
		</Button>
	);
}
