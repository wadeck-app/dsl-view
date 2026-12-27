import React from 'react';

import { fillClasses, joinClasses } from '@dsl-ui/utils/colors/fillClasses.js';
import { dataAttributesOf, stackSemantics, usableRef, type StackElement, type StackRole } from '@dsl-ui/utils/stack/stackSemantics.js';
import { stackGapAxisClasses } from '@dsl-ui/utils/stack/stackGap.js';
import { stackPaddingClasses, type StackPaddingBottomStep, type StackPaddingStep } from '@dsl-ui/utils/stack/stackPadding.js';
import { dimmedAttribute } from '@dsl-ui/utils/stack/stackDimmed.js';
import { stackRevealClasses } from '@dsl-ui/utils/stack/stackReveal.js';
import { hueVariables, usableHue } from '@dsl-ui/utils/colors/hueColors.js';
import { stickyShellBarClasses } from '@dsl-ui/utils/dom/stickyShellBar.js';
import { warnUnknownChoice } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';

type TailwindGap = 'gap-0' | 'gap-0.5' | 'gap-1' | 'gap-1.5' | 'gap-2' | 'gap-2.5' | 'gap-3' | 'gap-4' | 'gap-5' | 'gap-6' | 'gap-7' | 'gap-8' | 'gap-9' | 'gap-10' | 'gap-12' | 'gap-16';

// @formatter:off
// A record keyed by the prop union, so adding a value to the union without listing it here fails to compile.
const GAP_CHOICES: Record<TailwindGap, true> = {
	'gap-0': true, 'gap-0.5': true, 'gap-1': true, 'gap-1.5': true, 'gap-2': true, 'gap-2.5': true, 'gap-3': true, 'gap-4': true,
	'gap-5': true, 'gap-6': true, 'gap-7': true, 'gap-8': true, 'gap-9': true, 'gap-10': true, 'gap-12': true, 'gap-16': true,
};
// Across the stack (the horizontal axis of a column), with the names of HorizontalStack.align. Unset keeps the children stretched.
const ALIGN_CLASSES = { 'items-start': 'items-start', 'items-center': 'items-center', 'items-end': 'items-end', 'items-stretch': 'items-stretch' } as const;
// Full class names, Tailwind reads source text. The margin starts the stack from its start edge (a nested group under its title).
const INDENT_CLASSES = { 1: 'ml-1', 2: 'ml-2', 3: 'ml-3', 4: 'ml-4', 6: 'ml-6', 8: 'ml-8' } as const;
// @formatter:on
// Written out in full, Tailwind reads source text; the colour is the inline --hue-fill of hueColors.ts.
// Important and left-only: a parent with `divided` (divide-y divide-border) colours the borders of its children with a more specific selector, which would turn the rule of every row but the first grey.
const RULE_CLASSES = 'border-l-2 !border-l-[color:var(--hue-fill)]';
// The background of a row that says something went wrong (a log line by level), full class names for Tailwind.
const TINT_CLASSES = { danger: 'bg-danger-bg', warning: 'bg-warning-bg' } as const;

export interface VerticalStackProps {
	gap?: TailwindGap;
	/** Lets a long word with no space (a command, a path, an id) wrap inside the stack instead of pushing it wider: `overflow-wrap: anywhere`, and the stack may shrink in its parent. @default false */
	breakWords?: boolean;
	/** A different gap along the row (between columns), with the values of `gap`, which it overrides for that axis only (a wrapping row with wide columns and tight lines). */
	gapX?: TailwindGap;
	/** A different gap along the column (between lines), with the values of `gap`, which it overrides for that axis only (a wrapping row with wide columns and tight lines). */
	gapY?: TailwindGap;
	/** Where the children sit across the stack: `items-start`, `items-center`, `items-end` (each as wide as its content) or `items-stretch`. Unset: they stretch to the stack's width. */
	align?: keyof typeof ALIGN_CLASSES;
	/** A rule between the children (a list with dividers), in the border color. @default false */
	divided?: boolean;
	/** Moves the whole stack from its start edge by this step of the spacing scale (1, 2, 3, 4, 6 or 8): a nested group under its title. Unset: no indent. */
	indent?: keyof typeof INDENT_CLASSES;
	/**
	 * A coloured rule on the start edge, 2px, in the colour of this hue (0 to 360, a hue angle: a step's colour computed from its order), 3:1 or more on the
	 * page in both themes. With `indent` the rule sits at the edge of the indented group; without it, on the edge of the stack itself (a row of a list). 360 is the same
	 * hue as 0; any other number outside 0..360 wraps modulo 360 (reported); a value that is not a number is ignored (reported). The content touches the
	 * rule: add `paddingX` to space it.
	 */
	ruleHue?: number;
	/** A background that marks the stack as a problem: `danger` or `warning` (a log row by level), in both themes. Unset: no background. Any other value is reported and ignored. */
	tint?: keyof typeof TINT_CLASSES;
	/** The stack is a target of a link or a scroll to (a log row found by a search): when scrolled to, it stops below the app shell bar and its sub-bar, not under them. @default false */
	anchor?: boolean;
	/** Takes the stack out of the page (`display: none`) while its children stay mounted: a form that is replaced by a status line while it is busy keeps its fields, their values and the focus target. Unset: shown. */
	hidden?: boolean;
	/** Fades the whole stack to 60% (a figure the daemon is not sure about) and writes `data-dimmed="true"` on it, for a test or a host. Unset: normal. */
	dimmed?: boolean;
	/**
	 * Takes the height its parent gives it (a dashboard tile) instead of the height of its content, so children that
	 * also `fill` (a Chart, a nested stack, a Card) share the room left. The parent needs a definite height.
	 * @default false
	 */
	fill?: boolean;
	/**
	 * Sticks the stack under the app shell bar while the page scrolls (`top: var(--app-shell-bar-height, 0px)`: the top of the page when there is no shell),
	 * above the page content and below the bar and every overlay. The stack has no background: content scrolls visibly behind it unless it sits in a surface (a Card).
	 * Sticks within its parent, which must be taller than the stack and must not clip. Only `true` switches it on.
	 * @default false
	 */
	sticky?: boolean;
	/**
	 * The HTML element of the stack: `div` (default), `ul` or `ol` (a list: its children are expected to be `li`, not enforced), `li`
	 * (an item of such a list), `section`, `nav`, `header` (the top band of a page or a section) or `span` (an inline column, for a stack inside a button or a sentence where a `div` is not valid). A `section` or a `nav` is a landmark and needs `ariaLabel`: without it the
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
	/** The id of the text that describes the stack (a `Tooltip` around it sets it, or a page names its own hint). Written as `aria-describedby`. */
	'aria-describedby'?: string;
	/** Data attributes (`data-testid`...) are passed to the root element. */
	[dataAttribute: `data-${string}`]: string | undefined;
	/** @slot tag:atomic, tag:composite, tag:disposition */
	children: React.ReactNode;
}

/**
 * @registryCategory disposition
 * @registryTags layout
 */
export function VerticalStack({ gap = 'gap-4', gapX, gapY, breakWords = false, align, divided = false, indent, ruleHue, tint, anchor = false, hidden = false, dimmed = false, 'aria-describedby': describedBy, group, reveal, fill = false, sticky, as, role, ariaLabel, id, ariaLevel, ariaSelected, elementRef, padding, paddingX, paddingY, paddingTop, paddingBottom, children, ...rest }: VerticalStackProps) {
	warnUnknownChoice('VerticalStack', 'gap', gap, GAP_CHOICES);
	warnUnknownChoice('VerticalStack', 'align', align, ALIGN_CLASSES);
	warnUnknownChoice('VerticalStack', 'indent', indent, INDENT_CLASSES);
	const hue = usableHue('VerticalStack', ruleHue);
	warnUnknownChoice('VerticalStack', 'tint', tint, TINT_CLASSES);
	const tintClass = tint !== undefined && Object.prototype.hasOwnProperty.call(TINT_CLASSES, tint) ? TINT_CLASSES[tint] : undefined;
	const { Tag, attributes: semantics } = stackSemantics('VerticalStack', { as, role, ariaLabel, id, ariaLevel, ariaSelected });
	const attributes = typeof describedBy === 'string' && describedBy !== '' ? { ...semantics, 'aria-describedby': describedBy } : semantics;
	// Only data attributes reach the root: any other key a caller spreads in stays out of the DOM.
	return <Tag ref={usableRef('VerticalStack', elementRef) as never} className={joinClasses(hidden ? 'hidden' : Tag === 'span' ? 'inline-flex flex-col' : 'flex flex-col', gap, align === undefined ? undefined : ALIGN_CLASSES[align], divided && 'divide-y divide-border', ...stackGapAxisClasses('VerticalStack', { gapX, gapY }), breakWords && 'min-w-0 [overflow-wrap:anywhere]', ...stackPaddingClasses('VerticalStack', { padding, paddingX, paddingY, paddingTop, paddingBottom }), indent === undefined ? undefined : INDENT_CLASSES[indent], fillClasses(fill), stickyShellBarClasses('VerticalStack', sticky), tintClass, anchor && 'scroll-mt-shell-stack', ...stackRevealClasses('VerticalStack', { group, reveal }), hue !== undefined && RULE_CLASSES, dimmed && 'opacity-60')} style={hue === undefined ? undefined : hueVariables(hue)} hidden={hidden ? true : undefined} {...dimmedAttribute(dimmed)} {...attributes} {...dataAttributesOf(rest)}>{children}</Tag>;
}
