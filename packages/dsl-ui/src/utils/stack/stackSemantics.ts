import type React from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { classFor } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';

// The semantics both stacks share: the element, the role, the accessible name, the id and the data attributes. One place, so
// VerticalStack and HorizontalStack never drift apart.

// @formatter:off
// Values equal keys: `classFor` looks the element up in the map, so a made-up tag can never reach the DOM.
const ELEMENTS = { div: 'div', ul: 'ul', li: 'li', section: 'section', nav: 'nav', ol: 'ol', span: 'span', header: 'header' } as const;
// Keyed by the role union, so adding a role to the union without listing it here fails to compile.
const ROLES: Record<StackRole, true> = { group: true, list: true, listitem: true, region: true, navigation: true, toolbar: true, status: true, note: true, img: true, tree: true, treeitem: true, listbox: true, option: true, tabpanel: true };
// @formatter:on

export type StackElement = keyof typeof ELEMENTS;
export type StackRole = 'group' | 'list' | 'listitem' | 'region' | 'navigation' | 'toolbar' | 'status' | 'note' | 'img' | 'tree' | 'treeitem' | 'listbox' | 'option' | 'tabpanel';

// The props are declared, with their documentation, in each stack's own props interface: the entries generator reads only what an interface declares itself.
export interface StackSemanticsProps {
	as?: StackElement;
	role?: StackRole;
	ariaLabel?: string;
	id?: string;
	ariaLevel?: number;
	ariaSelected?: boolean;
}

/** The `data-*` entries of a props object: the only keys that reach the root element, any other key a caller spreads in stays out of the DOM. */
export function dataAttributesOf(rest: Record<string, unknown>): Record<string, unknown> {
	return Object.fromEntries(Object.entries(rest).filter(([key]) => key.startsWith('data-')));
}

/** A text prop that may be absent: `undefined` for nothing or an empty text; anything but a text is reported under `component` and ignored. */
export function textOf(component: string, prop: string, value: unknown): string | undefined {
	if (value === undefined || value === null || value === '') {
		return undefined;
	}
	if (typeof value === 'string') {
		return value;
	}
	reportAuthoringMistake(`[${component}] ${prop} expects a text but received ${Array.isArray(value) ? 'a list' : typeof value}: it is ignored.`);
	return undefined;
}

/**
 * A true-or-false prop that may be absent: the boolean, or `undefined` for no value (`null` counts as none). Anything else is reported under `component`
 * with `outcome` saying what happens instead ("it is ignored."), and gives `undefined`. One message shape for every boolean option.
 */
export function booleanOf(component: string, prop: string, value: unknown, outcome: string): boolean | undefined {
	if (value === undefined || value === null) {
		return undefined;
	}
	if (typeof value === 'boolean') {
		return value;
	}
	reportAuthoringMistake(`[${component}] ${prop} expects true or false (received ${typeof value}): ${outcome}`);
	return undefined;
}

/** A ref a stack can hand to its element: a callback or a ref object. Anything else (a page cannot make one) is reported and left out, so React never warns. */
export function usableRef(component: string, value: unknown): React.Ref<HTMLElement> | undefined {
	if (value === undefined || value === null) {
		return undefined;
	}
	if (typeof value === 'function' || (typeof value === 'object' && !Array.isArray(value) && 'current' in value && !Object.isFrozen(value) && Object.getOwnPropertyDescriptor(value, 'current')?.writable === true)) {
		return value as React.Ref<HTMLElement>;
	}
	reportAuthoringMistake(`[${component}] elementRef expects a callback or a ref object (code only), got ${Array.isArray(value) ? 'a list' : typeof value}: ignored.`);
	return undefined;
}

/** The element and the attributes (role, aria-label, id) of a stack, with the authoring mistakes reported under `component`. */
export function stackSemantics(component: string, { as, role, ariaLabel, id, ariaLevel, ariaSelected }: StackSemanticsProps): { Tag: StackElement; attributes: Record<string, string | undefined> } {
	// classFor answers with a value of ELEMENTS (or its fallback), whose values are the element names.
	const Tag = classFor<StackElement>(component, 'as', as, ELEMENTS, 'div') as StackElement;
	const label = textOf(component, 'ariaLabel', ariaLabel);
	let usableRole: StackRole | undefined;
	if (role !== undefined && role !== null) {
		if (typeof role === 'string' && Object.prototype.hasOwnProperty.call(ROLES, role)) {
			usableRole = role;
		} else {
			reportAuthoringMistake(`[${component}] unknown role "${String(role)}": no role is written. Allowed values: ${Object.keys(ROLES).join(', ')}.`);
		}
	}
	if (label === undefined) {
		if (Tag === 'section' || Tag === 'nav') {
			reportAuthoringMistake(`[${component}] as "${Tag}" needs an ariaLabel: a landmark without a name cannot be told apart by assistive technology. Add ariaLabel.`);
		}
		if (usableRole === 'region' || usableRole === 'navigation' || usableRole === 'img' || usableRole === 'tree' || usableRole === 'listbox' || usableRole === 'tabpanel') {
			reportAuthoringMistake(`[${component}] role "${usableRole}" needs an ariaLabel: a landmark without a name cannot be told apart by assistive technology. Add ariaLabel.`);
		}
	}
	// aria-label is not allowed on a generic div: the name only counts once the div is a group.
	const finalRole = usableRole ?? (label !== undefined && (Tag === 'div' || Tag === 'span') ? 'group' : undefined);
	// aria-level is for a list item or a tree item, aria-selected for a tree item or an option: on another role the attribute means nothing, so it is reported and left out.
	let level: string | undefined;
	if (ariaLevel !== undefined && ariaLevel !== null) {
		if (typeof ariaLevel !== 'number' || !Number.isInteger(ariaLevel) || ariaLevel < 1) {
			reportAuthoringMistake(`[${component}] ariaLevel ${String(ariaLevel)}: a whole number, 1 or more, is expected. It is not written.`);
		} else if (finalRole !== 'treeitem' && finalRole !== 'listitem') {
			reportAuthoringMistake(`[${component}] ariaLevel needs role treeitem or listitem (got ${finalRole ?? 'none'}): it is not written.`);
		} else {
			level = String(ariaLevel);
		}
	}
	let selected: string | undefined;
	if (ariaSelected !== undefined && ariaSelected !== null) {
		if (finalRole !== 'treeitem' && finalRole !== 'option') {
			reportAuthoringMistake(`[${component}] ariaSelected needs role treeitem or option (got ${finalRole ?? 'none'}): it is not written.`);
		} else {
			selected = String(ariaSelected === true);
		}
	}
	return { Tag, attributes: { role: finalRole, 'aria-label': label, id: textOf(component, 'id', id), 'aria-level': level, 'aria-selected': selected } };
}
