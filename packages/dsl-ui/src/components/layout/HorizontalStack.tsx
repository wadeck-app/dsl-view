import React from 'react';

import { fillClasses, fillItemClasses, joinClasses } from '@dsl-ui/utils/colors/fillClasses.js';
import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { dataAttributesOf, stackSemantics, usableRef, type StackElement, type StackRole } from '@dsl-ui/utils/stack/stackSemantics.js';
import { stackGapAxisClasses } from '@dsl-ui/utils/stack/stackGap.js';
import { stackPaddingClasses, type StackPaddingBottomStep, type StackPaddingStep } from '@dsl-ui/utils/stack/stackPadding.js';
import { dimmedAttribute } from '@dsl-ui/utils/stack/stackDimmed.js';
import { stackRevealClasses } from '@dsl-ui/utils/stack/stackReveal.js';
import { warnUnknownChoice } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';

type TailwindGap = 'gap-0' | 'gap-0.5' | 'gap-1' | 'gap-1.5' | 'gap-2' | 'gap-2.5' | 'gap-3' | 'gap-4' | 'gap-5' | 'gap-6' | 'gap-7' | 'gap-8' | 'gap-9' | 'gap-10' | 'gap-12' | 'gap-16';
type TailwindAlign = 'items-start' | 'items-center' | 'items-end' | 'items-stretch' | 'items-baseline';
type TailwindJustify = 'justify-start' | 'justify-center' | 'justify-end' | 'justify-between' | 'justify-around' | 'justify-evenly';

/**
 * How one child behaves in the row: `fixed` a 20rem column, `flex` takes the free space and may shrink, `auto` its natural width and never shrinks
 * (a clock, a badge), `shrink` its natural width but may shrink below it (a label that truncates or wraps), `end` pushes itself and the next children to
 * the end of the row and never shrinks (the trailing actions).
 */
export type HorizontalStackItemSize = 'fixed' | 'flex' | 'auto' | 'shrink' | 'end';

// @formatter:off
const ITEM_SIZE_CLASSES: Record<HorizontalStackItemSize, string> = {
	fixed: 'w-80 shrink-0',
	flex: 'flex-1 min-w-0',
	auto: 'shrink-0',
	shrink: 'min-w-0',
	end: 'ml-auto shrink-0',
};
// Records keyed by the prop unions, so adding a value to a union without listing it here fails to compile.
const GAP_CHOICES: Record<TailwindGap, true> = {
	'gap-0': true, 'gap-0.5': true, 'gap-1': true, 'gap-1.5': true, 'gap-2': true, 'gap-2.5': true, 'gap-3': true, 'gap-4': true,
	'gap-5': true, 'gap-6': true, 'gap-7': true, 'gap-8': true, 'gap-9': true, 'gap-10': true, 'gap-12': true, 'gap-16': true,
};
const ALIGN_CHOICES: Record<TailwindAlign, true> = {
	'items-start': true, 'items-center': true, 'items-end': true, 'items-stretch': true, 'items-baseline': true,
};
const JUSTIFY_CHOICES: Record<TailwindJustify, true> = {
	'justify-start': true, 'justify-center': true, 'justify-end': true, 'justify-between': true, 'justify-around': true, 'justify-evenly': true,
};
// Max-width variants on purpose: a base `hidden` plus a breakpoint `flex` can lose against the base `flex` across module stylesheets.
const HIDDEN_BELOW_CLASSES = { sm: 'max-sm:hidden', md: 'max-md:hidden', lg: 'max-lg:hidden' } as const;
// @formatter:on

/**
 * One grid track, in rem: `minmax(<min>rem, <max><unit>)`. `unit` is `rem` (a fixed or capped track, the default) or `fr`
 * (a share of the free space: `max` is the weight). `{ min: 12, max: 1, unit: fr }` is `minmax(12rem, 1fr)`,
 * `{ min: 10, max: 10 }` is `minmax(10rem, 10rem)`, a track of exactly 10rem.
 */
export interface HorizontalStackColumn {
	/** Smallest width of the track, in rem (0 or more). */
	min: number;
	/** Largest width in rem, or the weight when `unit` is `fr` (above 0). In rem it cannot be below `min`. */
	max: number;
	/** @default 'rem' */
	unit?: 'rem' | 'fr';
}

const COLUMN_UNITS: Record<NonNullable<HorizontalStackColumn['unit']>, true> = { rem: true, fr: true };

// Returns the `grid-template-columns` value of a valid list of columns, or the reason it is not one.
function columnsTemplate(columns: unknown): { template: string } | { problem: string } {
	if (!Array.isArray(columns) || columns.length === 0) {
		return { problem: `expected a non-empty list of { min, max, unit? } but received ${Array.isArray(columns) ? 'an empty list' : typeof columns}.` };
	}
	const tracks: string[] = [];
	for (const [index, column] of columns.entries()) {
		const where = `entry ${index}`;
		if (column === null || typeof column !== 'object') {
			return { problem: `${where} is not an object { min, max, unit? }.` };
		}
		const { min, max, unit = 'rem' } = column as Partial<HorizontalStackColumn>;
		if (!Object.prototype.hasOwnProperty.call(COLUMN_UNITS, String(unit))) {
			return { problem: `${where} has unit "${String(unit)}". Use rem or fr.` };
		}
		if (typeof min !== 'number' || !Number.isFinite(min) || min < 0) {
			return { problem: `${where} has min ${String(min)}: a number of rem, 0 or more, is expected.` };
		}
		if (typeof max !== 'number' || !Number.isFinite(max) || max <= 0) {
			return { problem: `${where} has max ${String(max)}: a number above 0 is expected.` };
		}
		if (unit === 'rem' && max < min) {
			return { problem: `${where} has max ${max} below min ${min}.` };
		}
		tracks.push(`minmax(${min}rem, ${max}${unit})`);
	}
	return { template: tracks.join(' ') };
}

// Returns the `grid-template-columns` value of a minimum column width in rem, or the reason it is not one.
function minColumnTemplate(minColumn: unknown): { template: string } | { problem: string } {
	if (typeof minColumn !== 'number' || !Number.isFinite(minColumn) || minColumn <= 0) {
		return { problem: `minColumn ${String(minColumn)}: a number of rem above 0 is expected.` };
	}
	return { template: `repeat(auto-fill, minmax(${minColumn}rem, 1fr))` };
}

export interface HorizontalStackProps {
	/** Hides the stack below this Tailwind breakpoint (`sm` 640px, `md` 768px, `lg` 1024px) with CSS only: it stays in the DOM and keeps what it holds (a search box keeps its focus and text), so the same node can be shown and hidden by the width alone. Unset: always shown. */
	hiddenBelow?: keyof typeof HIDDEN_BELOW_CLASSES;
	gap?: TailwindGap;
	/** Lets a long word with no space (a command, a path, an id) wrap inside the stack instead of pushing it wider: `overflow-wrap: anywhere`, and the stack may shrink in its parent. @default false */
	breakWords?: boolean;
	/** A different gap along the row (between columns), with the values of `gap`, which it overrides for that axis only (a wrapping row with wide columns and tight lines). */
	gapX?: TailwindGap;
	/** A different gap along the column (between lines), with the values of `gap`, which it overrides for that axis only (a wrapping row with wide columns and tight lines). */
	gapY?: TailwindGap;
	align?: TailwindAlign;
	justify?: TailwindJustify;
	/**
	 * Takes the height its parent gives it (a dashboard tile) instead of the height of its content. Children that
	 * should follow set `fill` themselves, or `align: items-stretch` to stretch every child. The wrapper of an item
	 * that has a size (`itemSizes`) always stretches to the row and hosts its child as a column, so a `fill` child
	 * grows there whatever `align` is. The parent needs a definite height.
	 * @default false
	 */
	fill?: boolean;
	/**
	 * Lets the children move to the next line when the row is too narrow, instead of squeezing them (a row of buttons
	 * or filters on a small screen). Children keep their own size and wrap whole. It also applies to nodes another
	 * module contributes into the row, since the container wraps. Without it the row stays on one line, as before.
	 * @default false
	 */
	wrap?: boolean;
	/**
	 * Shows the first line only: the children wrap as with `wrap`, the stack is one line of text high (`1lh`) and clips what wrapped out of sight, and it may shrink
	 * in its parent (`min-w-0`). A name followed by a folder: the folder drops out when there is no room instead of squeezing the name or opening a second line.
	 * @default false
	 */
	oneLine?: boolean;
	/**
	 * Keeps the row at least as tall as a small control (a `Button` of size sm, 26px), so a row that sometimes holds a button and sometimes only text
	 * does not change height when the button appears. Only `true` switches it on. @default false
	 */
	reserveControlHeight?: boolean;
	/**
	 * Lays the row out as a CSS grid with these column tracks instead of a flex row (a flexible field then a fixed button:
	 * `[{ min: 12, max: 1, unit: fr }, { min: 10, max: 10 }]` is `minmax(12rem, 1fr) minmax(10rem, 10rem)`). Children fill the
	 * tracks in order and wrap onto the next grid row; `gap`, `align`, `justify` and `fill` still apply, `wrap` and `itemSizes`
	 * do not (the tracks size the children). A malformed list is reported once and the usual flex row is used.
	 */
	columns?: ReadonlyArray<HorizontalStackColumn>;
	/**
	 * Lays the children out as a grid of equal columns as many as fit the width, none narrower than this many rem (a grid of cards: one column on a
	 * phone, two, three as the page widens). `gap` applies. Not with `columns` (reported, `columns` wins). A value that is not a number above 0 is reported and the usual flex row is used.
	 */
	minColumn?: number;
	/**
	 * The HTML element of the stack: `div` (default), `ul` or `ol` (a list: its children are expected to be `li`, not enforced), `li`
	 * (an item of such a list), `section`, `nav`, `header` (the top band of a page or a section) or `span` (an inline row, for a stack inside a button or a sentence where a `div` is not valid). A `section` or a `nav` is a landmark and needs `ariaLabel`: without it the
	 * mistake is reported.
	 */
	as?: StackElement;
	/**
	 * The role of the stack for assistive technology: `group`, `list`, `listitem`, `region`, `navigation`, `toolbar`, `status`, `note`, `img`, `tree`, `treeitem`, `listbox`, `option` or `tabpanel`. Any
	 * other value is reported and not written. Needed only when the element alone does not say it (a `div` that is a toolbar).
	 */
	role?: StackRole;
	/**
	 * The accessible name of the stack. A `div` that has one is announced as a named `group` (unless `role` says otherwise). Needed on a
	 * `section`, a `nav`, `role: region` and `role: navigation`.
	 */
	ariaLabel?: string;
	/** With `role` treeitem or listitem: the depth of the item in its tree or list (a whole number, 1 or more), written as `aria-level`. Another role: reported, not written. */
	ariaLevel?: number;
	/** With `role` treeitem or option: whether the item is selected, written as `aria-selected`. Another role: reported, not written. Unset: nothing is written. */
	ariaSelected?: boolean;
	/** The `id` of the element, so a page can link to it or a label can point at it. */
	id?: string;
	/** Inner space of the stack: `sm` 8px, `md` 12px, `lg` 16px, on every side. Unset: none. */
	padding?: StackPaddingStep;
	/** Inner space left and right only (wins over `padding` on that axis). */
	paddingX?: StackPaddingStep;
	/** Inner space above and below only (wins over `padding` on that axis). */
	paddingY?: StackPaddingStep;
	/** Inner space above only (wins over `paddingY` and `padding` for the top side; the bottom keeps them). */
	paddingTop?: StackPaddingStep;
	/** Inner space below only (wins over `paddingY` and `padding` for the bottom side; the top keeps them). Besides `sm`, `md` and `lg`, `reserve` pads by the CSS variable `--dsl-bottom-reserve` (`var(--dsl-bottom-reserve, 0px)`, 0px when unset): the room a bar floating at the bottom needs, set on an ancestor. `reserve` is for this prop only: on `padding`, `paddingX`, `paddingY` or `paddingTop` it is reported and ignored. */
	paddingBottom?: StackPaddingBottomStep;
	/** Code only: receives the root element of the stack (to measure its width, to find it when scrolling). A ref object or a callback. */
	elementRef?: React.Ref<HTMLElement>;
	/** Makes the stack the area whose hover, or whose focus inside, shows the `reveal` stacks within it (the buttons of a card). Unset: not an area. */
	group?: boolean;
	/** Hides the stack (transparent, still in the layout, the DOM and the tab order) until the pointer is over the nearest `group` stack above or the focus is inside it or inside the stack itself. Unset: always visible. */
	reveal?: boolean;
	/** Fades the whole stack to 60% (a figure the daemon is not sure about) and writes `data-dimmed="true"` on it, for a test or a host. Unset: normal. */
	dimmed?: boolean;
	/** The id of the text that describes the stack (a `Tooltip` around it sets it, or a page names its own hint). Written as `aria-describedby`. */
	'aria-describedby'?: string;
	/** Data attributes (`data-testid`...) are passed to the root element. */
	[dataAttribute: `data-${string}`]: string | undefined;
	/** @slot tag:atomic, tag:composite, tag:disposition */
	children: React.ReactNode;
	/**
	 * Per-child sizing, parallel array to `children` (same length/order).
	 * Entries are `undefined` for children that don't opt into sizing (render unwrapped, as today).
	 */
	itemSizes?: (HorizontalStackItemSize | undefined)[];
}

/**
 * @registryCategory disposition
 * @registryTags layout
 *
 * IN SCOPE: horizontal flex container with configurable gap, alignment, and justification.
 * OUT OF SCOPE: business-specific layouts - use PageHeader.headerActions for header+button patterns.
 */
export function HorizontalStack({ hiddenBelow, gap = 'gap-3', gapX, gapY, breakWords = false, align = 'items-center', justify, fill = false, wrap = false, oneLine = false, reserveControlHeight = false, columns, minColumn, dimmed = false, 'aria-describedby': describedBy, children, itemSizes, as, role, ariaLabel, id, ariaLevel, ariaSelected, elementRef, group, reveal, padding, paddingX, paddingY, paddingTop, paddingBottom, ...rest }: HorizontalStackProps) {
	// Only data attributes reach the root: any other key a caller spreads in stays out of the DOM.
	const dataAttributes = dataAttributesOf(rest);
	const { Tag, attributes: semantics } = stackSemantics('HorizontalStack', { as, role, ariaLabel, id, ariaLevel, ariaSelected });
	const attributes = typeof describedBy === 'string' && describedBy !== '' ? { ...semantics, 'aria-describedby': describedBy } : semantics;
	warnUnknownChoice('HorizontalStack', 'gap', gap, GAP_CHOICES);
	warnUnknownChoice('HorizontalStack', 'align', align, ALIGN_CHOICES);
	warnUnknownChoice('HorizontalStack', 'justify', justify, JUSTIFY_CHOICES);
	warnUnknownChoice('HorizontalStack', 'hiddenBelow', hiddenBelow, HIDDEN_BELOW_CLASSES);
	const hiddenClass = hiddenBelow !== undefined && Object.prototype.hasOwnProperty.call(HIDDEN_BELOW_CLASSES, hiddenBelow) ? HIDDEN_BELOW_CLASSES[hiddenBelow] : undefined;
	itemSizes?.forEach(size => warnUnknownChoice('HorizontalStack', 'itemSizes', size, ITEM_SIZE_CLASSES));
	if (minColumn !== undefined && columns !== undefined && columns !== null) {
		reportAuthoringMistake('[HorizontalStack] minColumn is ignored when columns is set: the column tracks win. Remove one of the two.');
	}
	const grid = columns !== undefined && columns !== null ? columnsTemplate(columns) : minColumn === undefined ? undefined : minColumnTemplate(minColumn);
	if (grid && 'problem' in grid) {
		reportAuthoringMistake(`[HorizontalStack] ${columns !== undefined && columns !== null ? 'columns: ' : ''}${grid.problem} The usual flex row is used instead.`);
	}
	if (grid && 'template' in grid) {
		if (reserveControlHeight === true) {
			reportAuthoringMistake('[HorizontalStack] reserveControlHeight is ignored when columns or minColumn is set: the grid row has no minimum height. Remove one of the two.');
		}
		if (itemSizes?.some(size => size)) {
			reportAuthoringMistake('[HorizontalStack] itemSizes is ignored when columns is set: the column tracks size the children. Remove one of the two.');
		}
		return (
			<Tag ref={usableRef('HorizontalStack', elementRef) as never} className={joinClasses('grid', hiddenClass, gap, align, justify, ...stackGapAxisClasses('HorizontalStack', { gapX, gapY }), breakWords && 'min-w-0 [overflow-wrap:anywhere]', ...stackPaddingClasses('HorizontalStack', { padding, paddingX, paddingY, paddingTop, paddingBottom }), fillClasses(fill), ...stackRevealClasses('HorizontalStack', { group, reveal }), dimmed && 'opacity-60')} style={{ gridTemplateColumns: grid.template }} {...dimmedAttribute(dimmed)} {...attributes} {...dataAttributes}>
				{children}
			</Tag>
		);
	}
	if (typeof reserveControlHeight !== 'boolean') {
		reportAuthoringMistake(`[HorizontalStack] reserveControlHeight must be true or false; got ${JSON.stringify(reserveControlHeight)}, ignored.`);
	}
	if (reserveControlHeight === true && oneLine === true) {
		reportAuthoringMistake('[HorizontalStack] reserveControlHeight and oneLine fight: the control-height minimum is taller than one line of text, so the row shows part of the second line. Keep one of the two.');
	}
	if (typeof oneLine !== 'boolean') {
		reportAuthoringMistake(`[HorizontalStack] oneLine must be true or false; got ${JSON.stringify(oneLine)}, ignored.`);
	}
	const containerClass = joinClasses(Tag === 'span' ? 'inline-flex' : 'flex', hiddenClass, (wrap || oneLine === true) && 'flex-wrap', oneLine === true && 'h-[1lh] min-w-0 overflow-hidden', reserveControlHeight === true && 'min-h-[1.625rem]', gap, align, justify, ...stackGapAxisClasses('HorizontalStack', { gapX, gapY }), breakWords && 'min-w-0 [overflow-wrap:anywhere]', ...stackPaddingClasses('HorizontalStack', { padding, paddingX, paddingY, paddingTop, paddingBottom }), fillClasses(fill), ...stackRevealClasses('HorizontalStack', { group, reveal }), dimmed && 'opacity-60');
	if (!itemSizes || itemSizes.every(size => !size)) {
		return <Tag ref={usableRef('HorizontalStack', elementRef) as never} className={containerClass} {...dimmedAttribute(dimmed)} {...attributes} {...dataAttributes}>{children}</Tag>;
	}
	const items = React.Children.toArray(children);
	return (
		<Tag ref={usableRef('HorizontalStack', elementRef) as never} className={containerClass} {...dimmedAttribute(dimmed)} {...attributes} {...dataAttributes}>
			{items.map((child, i) => {
				const size = itemSizes[i];
				return size ? <div key={i} className={joinClasses(ITEM_SIZE_CLASSES[size], fillItemClasses(fill)) || undefined}>{child}</div> : child;
			})}
		</Tag>
	);
}
