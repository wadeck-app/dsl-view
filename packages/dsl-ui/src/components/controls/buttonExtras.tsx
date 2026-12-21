import React from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/devDiagnostics.js';
import { usableRef } from '@dsl-ui/utils/stackSemantics.js';

import { Badge } from '../display/Badge.js';
import { iconByName } from '../display/iconByName.js';

// What ButtonAction and ChipButton share beyond the look: a popup hint, a trailing icon, a count, an element ref. One place, so the two buttons
// validate, report and write the same thing.

// @formatter:off
// Values equal keys: the lookup answers only for a name of this list, so a made-up value never reaches aria-haspopup.
const POPUPS = { menu: 'menu', dialog: 'dialog', listbox: 'listbox', tree: 'tree', grid: 'grid' } as const;
const TRAILING_ICONS = { 'chevron-down': 'chevron-down', 'chevron-up': 'chevron-up', 'arrow-up': 'arrow-up', 'arrow-down': 'arrow-down', 'arrow-up-down': 'arrow-up-down' } as const;
// @formatter:on

export type ButtonPopup = keyof typeof POPUPS;
export type ButtonTrailingIcon = keyof typeof TRAILING_ICONS;

/** The `aria-haspopup` value for `popup`; an unknown one is reported and nothing is written. */
export function popupAttribute(component: string, popup: unknown): ButtonPopup | undefined {
	if (popup === undefined || popup === null) return undefined;
	if (typeof popup === 'string' && Object.prototype.hasOwnProperty.call(POPUPS, popup)) return popup as ButtonPopup;
	reportAuthoringMistake(`[${component}] unknown popup "${String(popup)}": aria-haspopup is not written. Allowed values: ${Object.keys(POPUPS).join(', ')}.`);
	return undefined;
}

/** The icon drawn after the label (decorative, `aria-hidden`); an unknown name is reported and nothing is drawn. */
export function trailingIconNode(component: string, trailingIcon: unknown, className: string): React.ReactNode {
	if (trailingIcon === undefined || trailingIcon === null || trailingIcon === '') return undefined;
	if (typeof trailingIcon === 'string' && Object.prototype.hasOwnProperty.call(TRAILING_ICONS, trailingIcon)) {
		return iconByName(trailingIcon, `${component}.trailingIcon`, className);
	}
	reportAuthoringMistake(`[${component}] "${String(trailingIcon)}" is not a trailing icon: none is drawn. Allowed values: ${Object.keys(TRAILING_ICONS).join(', ')}.`);
	return undefined;
}

/** The count to draw: a whole number above 0. `0` and no value draw nothing; anything else is reported and drawn as nothing. */
export function countToDraw(component: string, count: unknown): number | undefined {
	if (count === undefined || count === null) return undefined;
	if (typeof count !== 'number' || !Number.isInteger(count) || count < 0) {
		reportAuthoringMistake(`[${component}] count must be a whole number, 0 or more (received ${typeof count === 'number' ? String(count) : typeof count}): no count is drawn.`);
		return undefined;
	}
	return count > 0 ? count : undefined;
}

/** The count as a small badge after the label. It is hidden from assistive technology: the accessible name carries it ("<label>, <count>"). */
export function countBadgeNode(count: number): React.ReactElement {
	return (
		<span aria-hidden="true" data-button-count="" className="inline-flex">
			<Badge label={count} size="xs" />
		</span>
	);
}

/** The `fullWidth` option: true widens the button (and its tooltip wrapper); anything but a boolean is reported and counts as false. */
export function fullWidthOption(component: string, fullWidth: unknown): boolean {
	if (fullWidth === undefined || fullWidth === null) {
		return false;
	}
	if (typeof fullWidth === 'boolean') {
		return fullWidth;
	}
	reportAuthoringMistake(`[${component}] fullWidth expects true or false (received ${typeof fullWidth}): the button keeps its natural width.`);
	return false;
}

/** The `aria-expanded` value: true or false is written; anything else is reported and nothing is written. */
export function expandedAttribute(component: string, ariaExpanded: unknown): boolean | undefined {
	if (ariaExpanded === undefined || ariaExpanded === null) {
		return undefined;
	}
	if (typeof ariaExpanded === 'boolean') {
		return ariaExpanded;
	}
	reportAuthoringMistake(`[${component}] ariaExpanded expects true or false (received ${typeof ariaExpanded}): aria-expanded is not written.`);
	return undefined;
}

/** A ref a button can hand to its element (callback or ref object); anything else is reported and left out. */
export function buttonRef(component: string, elementRef: unknown): React.Ref<HTMLButtonElement> | undefined {
	return usableRef(component, elementRef) as React.Ref<HTMLButtonElement> | undefined;
}

/** Said once when an icon-only button is asked for something that needs room beside the icon. */
export function reportIconOnlyExtra(component: string, label: string, prop: 'trailingIcon' | 'count'): void {
	reportAuthoringMistake(`[${component}] "${label}": ${prop} is not drawn in an icon-only button (the square has no room). Drop iconOnly, or use IconButton for a count.`);
}
