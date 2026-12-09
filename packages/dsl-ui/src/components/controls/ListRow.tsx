import React, { useLayoutEffect, useRef } from 'react';

import { reportAuthoringMistake, reportAuthoringMistakeByKey } from '@dsl-ui/utils/devDiagnostics.js';

import { Button } from './_Button.js';

export interface ListRowProps {
	/**
	 * What the row shows, left to right: a dot or an icon, a name, a badge, a hint, a check. Display content only: the row is itself
	 * a button, so a button or a link inside it would be nested interactive content.
	 * @slot tag:atomic, tag:composite
	 */
	children?: React.ReactNode;
	/**
	 * This row is the chosen one of its list: a left accent border and a tinted fill, and `aria-pressed` (true or false). Leave it out
	 * for a row that only acts (no `aria-pressed` is written then: it would announce a toggle that is not one).
	 */
	selected?: boolean;
	/**
	 * This row is the one it is now (the open session, the checked-out branch): `aria-current="true"` and a bolder name. Independent of
	 * `selected`: the current row is not necessarily the one chosen to act on.
	 */
	current?: boolean;
	/** Switches the row off. Say why with `disabledReason`: it is the tooltip and the accessible description, and a row that is off without one is reported. */
	disabled?: boolean;
	/** Why the row is off; shown in its tooltip while it is. */
	disabledReason?: string;
	onClick?: () => void;
	onDoubleClick?: () => void;
	/** In a Dialog or Drawer: this row takes the focus when it opens, instead of the first control. */
	autoFocus?: boolean;
	/**
	 * The accessible name when the content does not read as one (a dot, a badge and a hint around the name). Named `ariaLabel` because the
	 * entries generator skips `aria-*` props, so the DOM spelling would be unreachable from a DSL page.
	 */
	ariaLabel?: string;
	/**
	 * Data attributes of the row, one `data-<key>` each (a test hook, a value a script or a stylesheet reads). Keys are lowercase words
	 * joined by dashes; values are text, numbers or booleans (written as text). A key or a value of another kind is reported and dropped.
	 */
	data?: Record<string, string | number | boolean>;
}

export interface ListRowGroupProps {
	/**
	 * The rows. Only `ListRow` goes here.
	 * @slot tag:list-row
	 */
	children?: React.ReactNode;
	/** The group's accessible name, required: the list has no visible label of its own. Named `ariaLabel` because the entries generator skips `aria-*` props. */
	ariaLabel: string;
}

const ROW_ATTRIBUTE = 'data-dsl-list-row';
const GROUP_ATTRIBUTE = 'data-dsl-list-row-group';
const ROW_SELECTOR = `[${ROW_ATTRIBUTE}]`;
const GROUP_SELECTOR = `[${GROUP_ATTRIBUTE}]`;
const DATA_KEY = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

// Geometry is the row's own (size none): the variant `chip` is geometry only, so every colour here is a token and none fights a variant.
// A row is one line, left-aligned (the base centres), at least 32px high; the accent border keeps its width at rest so selecting a row
// never moves its content. Selected is the primary tint, current only a bolder name.
// @formatter:off
const ROW_CLASS = 'w-full min-h-8 !justify-start text-left text-sm gap-2 px-3 py-1.5 border-l-2 border-transparent text-content hover:bg-muted-bg';
const SELECTED_CLASS = 'border-l-primary bg-primary-light hover:bg-primary-light';
const CURRENT_CLASS = 'font-semibold';
// @formatter:on

function dataAttributes(data: unknown): Record<string, string> {
	if (data === undefined || data === null) {
		return {};
	}
	if (typeof data !== 'object' || Array.isArray(data)) {
		reportAuthoringMistake(`[ListRow] data must be a map of key to text, number or boolean; got ${Array.isArray(data) ? 'a list' : typeof data}, ignored.`);
		return {};
	}
	const attributes: Record<string, string> = {};
	for (const [key, value] of Object.entries(data)) {
		if (value === undefined || value === null) {
			continue;
		}
		if (!DATA_KEY.test(key)) {
			reportAuthoringMistake(`[ListRow] data key "${key}" cannot be an attribute name (lowercase words joined by dashes: "session-id"); dropped.`);
			continue;
		}
		if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') {
			reportAuthoringMistake(`[ListRow] data "${key}" is ${Array.isArray(value) ? 'a list' : typeof value}: only text, numbers and booleans can be written as an attribute; dropped.`);
			continue;
		}
		attributes[`data-${key}`] = String(value);
	}
	return attributes;
}

/**
 * One full-width row of a list (a branch, a session, an entry to pick): a button that holds rich content, left-aligned, with a hover tint,
 * a focus ring, and a selected look (left accent border and tinted fill). For a toolbar chip use ChipButton; for one choice among two to five
 * use SegmentedControl; for nested data use TreeView; for a row of a table use DataTable.
 *
 * Semantics: the row is a button. `selected` is `aria-pressed` (the chosen row; a button cannot carry `aria-selected`), `current` is
 * `aria-current="true"` (the one it is now). Put several rows in a ListRowGroup to get the arrow keys; a lone row is a normal tab stop.
 *
 * Only a ListRowGroup accepts it as a child. Elsewhere the registry category (`disposition`) is what keeps it out of the slots that take
 * only `atomic` or `composite` content; a slot that takes all three categories still accepts it, which no tag can prevent.
 *
 * @registryCategory disposition
 * @registryTags list-row row list item
 */
export function ListRow({ children, selected, current, disabled, disabledReason, onClick, onDoubleClick, autoFocus, ariaLabel, data }: ListRowProps) {
	if (disabled && (disabledReason === undefined || disabledReason.trim() === '')) {
		reportAuthoringMistake('[ListRow] a row is disabled without a disabledReason: the person who cannot click it is not told why. Set `disabledReason`.');
	}
	return (
		<Button
			{...dataAttributes(data)}
			// What the row owns comes after the caller's data, so a data key cannot take it over.
			{...{ [ROW_ATTRIBUTE]: '' }}
			data-autofocus={autoFocus ? '' : undefined}
			variant="chip"
			size="none"
			sizeOverrideReason="A list row owns its geometry (full width, 32px high at least)."
			tooltipClassName="w-full"
			className={[ROW_CLASS, selected ? SELECTED_CLASS : '', current ? CURRENT_CLASS : ''].filter(Boolean).join(' ')}
			aria-pressed={selected === undefined ? undefined : selected}
			aria-current={current ? 'true' : undefined}
			aria-label={ariaLabel}
			disabled={disabled}
			disabledReason={disabledReason}
			onClick={onClick ? () => onClick() : undefined}
			onDoubleClick={onDoubleClick ? () => onDoubleClick() : undefined}
		>
			{children}
		</Button>
	);
}

function ownRows(group: HTMLElement): HTMLButtonElement[] {
	return Array.from(group.querySelectorAll<HTMLButtonElement>(ROW_SELECTOR)).filter(row => row.closest(GROUP_SELECTOR) === group);
}

// One tab stop for the whole group: the row that had the focus last, else the selected one, else the current one, else the first that is on.
function applyTabStops(group: HTMLElement, lastFocused: HTMLElement | null): void {
	const rows = ownRows(group);
	const enabled = rows.filter(row => !row.disabled);
	const stop =
		enabled.find(row => row === lastFocused) ??
		enabled.find(row => row.getAttribute('aria-pressed') === 'true') ??
		enabled.find(row => row.getAttribute('aria-current') === 'true') ??
		enabled[0];
	for (const row of rows) {
		const wanted = row === stop ? 0 : -1;
		if (row.tabIndex !== wanted) {
			row.tabIndex = wanted;
		}
	}
}

const MOVES = new Set(['ArrowDown', 'ArrowUp', 'Home', 'End']);

/**
 * A list of ListRow with one tab stop and the arrow keys: ArrowUp and ArrowDown move the focus to the previous and next row that is on,
 * Home and End to the first and last (no wrap-around: a list has two ends). The keys only move the focus; choosing a row is a click, Enter
 * or Space, as on any button. The tab stop is the row that had the focus last, else the selected row, else the current one, else the first.
 *
 * @registryCategory disposition
 * @registryTags list-row-group list rows
 */
export function ListRowGroup({ children, ariaLabel }: ListRowGroupProps) {
	if (typeof ariaLabel !== 'string' || ariaLabel.trim() === '') {
		reportAuthoringMistakeByKey('ListRowGroup.ariaLabel', () => '[ListRowGroup] has no ariaLabel: the list has no visible label, so a screen reader announces an unnamed group. Set `ariaLabel`.');
	}
	const groupRef = useRef<HTMLDivElement>(null);
	const lastFocused = useRef<HTMLElement | null>(null);

	// The tab stops are set on the DOM, not through a prop of each row: a row stays usable alone, and a row that appears through its own
	// state, or is switched off later, is picked up by the observer without the group having to render.
	useLayoutEffect(() => {
		const group = groupRef.current;
		if (group === null) {
			return;
		}
		applyTabStops(group, lastFocused.current);
		const observer = new MutationObserver(() => applyTabStops(group, lastFocused.current));
		observer.observe(group, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'aria-pressed', 'aria-current'] });
		return () => observer.disconnect();
	}, []);
	// Also after each render of the group: the observer does not see a row whose attributes did not change but whose tab stop did.
	useLayoutEffect(() => {
		if (groupRef.current !== null) {
			applyTabStops(groupRef.current, lastFocused.current);
		}
	});

	function rowOf(target: EventTarget): HTMLButtonElement | null {
		const group = groupRef.current;
		if (group === null || !(target instanceof Element)) {
			return null;
		}
		const row = target.closest<HTMLButtonElement>(ROW_SELECTOR);
		return row !== null && row.closest(GROUP_SELECTOR) === group ? row : null;
	}

	function onFocus(event: React.FocusEvent<HTMLDivElement>): void {
		const row = rowOf(event.target);
		if (row !== null && groupRef.current !== null) {
			lastFocused.current = row;
			applyTabStops(groupRef.current, row);
		}
	}

	function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
		if (!MOVES.has(event.key) || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
			return;
		}
		const row = rowOf(event.target);
		const group = groupRef.current;
		if (row === null || group === null) {
			return;
		}
		const enabled = ownRows(group).filter(candidate => !candidate.disabled);
		const index = enabled.indexOf(row);
		const targets: Record<string, number> = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: enabled.length - 1 };
		const to = Math.min(Math.max(targets[event.key] ?? index, 0), enabled.length - 1);
		// The key is ours even at an end: the page must not scroll under the list.
		event.preventDefault();
		enabled[to]?.focus();
	}

	return (
		<div ref={groupRef} role="group" aria-label={ariaLabel} {...{ [GROUP_ATTRIBUTE]: '' }} className="flex w-full flex-col" onFocus={onFocus} onKeyDown={onKeyDown}>
			{children}
		</div>
	);
}
