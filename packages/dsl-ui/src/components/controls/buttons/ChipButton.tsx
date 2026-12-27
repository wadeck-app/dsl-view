import React from 'react';

import { validatedDataAttributes } from '@dsl-ui/utils/stack/dataAttributes.js';
import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { textOf } from '@dsl-ui/utils/stack/stackSemantics.js';
import { classFor, warnUnknownChoice } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';
import { type ChipColor, CHIP_COLOR_CLASSES, DEFAULT_CHIP_COLORS } from '@dsl-ui/utils/colors/chipColors.js';
import { renderIconProp } from '@dsl-ui/components/display/icons/renderIconProp.js';
import { Button } from './_Button.js';
import { buttonRef, countBadgeNode, countToDraw, expandedAttribute, fullWidthOption, popupAttribute, trailingIconNode } from './buttonExtras.js';

export interface ChipButtonProps {
	/** Whether the chip is on. Leave it out for a chip that is not a toggle (a label that acts): it then has no pressed state and the resting look. */
	active?: boolean;
	/** The palette of the chip. An unknown name is reported and draws the default palette; an empty text means none. Ignored, and reported, with `look: row`. */
	color?: ChipColor;
	/** Tints the RESTING chip: `neutral` (grey fill), `info`, `success`, `warning`, `danger` or `primary` (a state shown as a chip, not a filter). An active chip keeps its active look. Unset or an empty text: the plain chip. Ignored, and reported, with `look: row`. */
	tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'primary';
	/**
	 * `chip` (default) is the bordered pill. `row` is a list-row look: no border at rest, one on hover, text on the left and a `trailingIcon` at the far end,
	 * no tint (`tone` and `color` are reported and ignored; an active row keeps its active look) and a square corner whatever the `shape`. Pair it with `fullWidth`.
	 */
	look?: 'chip' | 'row';
	/** The chip fills the width of its container, and so does its tooltip wrapper. Anything but true or false is reported. */
	fullWidth?: boolean;
	onClick: () => void;
	/** @slot tag:atomic */
	children: React.ReactNode;
	shape?: 'pill' | 'square';
	/**
	 * How loudly the active state is drawn.
	 *
	 * 'subtle' (default) is the palette-tinted fill every existing chip uses, which suits a small
	 * set of filters where the label already carries the meaning.
	 *
	 * 'strong' fills with the primary colour, for a grid where the selection IS the content and has
	 * to be readable at a glance. The subtle active fill is the gray-100 fill, which against a white
	 * surface is almost indistinguishable from unselected - fine for three filters, useless for
	 * picking hours out of twenty-four.
	 */
	emphasis?: 'subtle' | 'strong';
	/**
	 * Icon drawn before the label: a name (the list of `Badge` and `Section`) from a DSL page, or an element from React.
	 * It is 14px inside the chip's 16px line, so the chip keeps its height.
	 *
	 * @iconProp
	 */
	icon?: React.ReactNode;
	'aria-pressed'?: boolean;
	'aria-label'?: string;
	title?: string;
	className?: string;
	disabled?: boolean;
	/** Why the chip is off; shown in its tooltip while it is. */
	disabledReason?: string;
	/** The chip element, for a host that focuses it or anchors something to it (a menu). A ref object or a callback, code only: anything else is reported and ignored. */
	elementRef?: React.Ref<HTMLButtonElement>;
	/** What the chip opens: writes `aria-haspopup` (`menu`, `dialog`, `listbox`, `tree` or `grid`). Pair it with `ariaExpanded`. An unknown value is reported and nothing is written. */
	popup?: 'menu' | 'dialog' | 'listbox' | 'tree' | 'grid';
	/** For a chip that opens or closes something (a menu, a panel): whether it is open. Writes aria-expanded; anything but true or false is reported. Same meaning as on ButtonAction. */
	ariaExpanded?: boolean;
	/** Id of what the chip opens or closes (aria-controls). Same meaning as on ButtonAction. */
	ariaControls?: string;
	/**
	 * A small icon after the label, hidden from assistive technology: a disclosure chevron or a sort direction (`arrow-up-down` unsorted, `arrow-up` / `arrow-down` sorted).
	 * Purely visual: it writes no `aria-sort`. An unknown name is reported.
	 *
	 * @iconProp
	 */
	trailingIcon?: 'chevron-down' | 'chevron-up' | 'arrow-up' | 'arrow-down' | 'arrow-up-down';
	/** A whole number after the label, drawn as a small badge and appended to the accessible name ("<label>, <count>"). Nothing is drawn for 0; anything but a whole number, 0 or more, is reported. */
	count?: number;
	/** `data-*` attributes written on the chip (`{ kind: 'sort' }` gives `data-kind="sort"`). Keys are lowercase words joined by dashes; values are text, numbers or booleans; others are reported and dropped. */
	data?: Record<string, string | number | boolean>;
}

const chipBaseClass = 'border px-2.5 py-0.5 text-xs leading-4 font-medium transition-colors cursor-pointer';

// Reuses the same token as the primary button, so a selected chip and a primary action cannot
// drift to different blues.
// Full class names: Tailwind reads source text.
const TONE_CLASSES = {
	neutral: 'border-border bg-muted-bg text-muted hover:opacity-80',
	// No --color-info border token exists: the ink doubles as the border.
	info: 'border-info-text bg-info-bg text-info-text hover:opacity-80',
	success: 'border-success bg-success-bg text-success-text hover:opacity-80',
	warning: 'border-warning bg-warning-bg text-warning-text hover:opacity-80',
	danger: 'border-danger bg-danger-bg text-danger hover:opacity-80',
	primary: 'border-primary bg-primary-light text-primary hover:opacity-80',
} as const;

// Important modifier on justify-between: Button's own justify-center would win by CSS order otherwise.
const LOOK_CLASSES = {
	chip: '',
	row: '!justify-between text-left',
} as const;
// The resting row: the border shows on hover only.
const ROW_RESTING = 'border-transparent text-muted hover:border-border hover:text-content';

const STRONG_ACTIVE = 'border-transparent bg-[var(--color-primary-solid)] text-primary-ink hover:bg-[var(--color-primary-solid-hover)]';

/**
 * @registryCategory disposition
 * @registryTags chip filter toggle
 */
export function ChipButton({
	active,
	color: colorGiven,
	tone: toneGiven,
	look,
	fullWidth,
	onClick,
	children,
	shape = 'pill',
	emphasis = 'subtle',
	icon,
	className = '',
	elementRef,
	popup,
	ariaExpanded,
	ariaControls,
	trailingIcon,
	count,
	data,
	...rest
}: ChipButtonProps) {
	// An empty text means "none" (a YAML select that was cleared), as for `textOf`: neither is reported as unknown.
	const color = colorGiven === ('' as typeof colorGiven) ? undefined : colorGiven;
	const tone = toneGiven === ('' as typeof toneGiven) ? undefined : toneGiven;
	const iconNode = renderIconProp(icon, 'ChipButton', 'h-3.5 w-3.5 shrink-0');
	const trailingNode = trailingIconNode('ChipButton', trailingIcon, 'h-3.5 w-3.5 shrink-0');
	const counted = countToDraw('ChipButton', count);
	const expanded = expandedAttribute('ChipButton', ariaExpanded);
	const wide = fullWidthOption('ChipButton', fullWidth);
	const lookClasses = classFor('ChipButton', 'look', look, LOOK_CLASSES, 'chip');
	const isRow = lookClasses === LOOK_CLASSES.row;
	if (isRow && tone !== undefined && tone !== null) {
		reportAuthoringMistake('[ChipButton] look "row" has no tint: tone is ignored.');
	}
	if (isRow && color !== undefined && color !== null) {
		reportAuthoringMistake('[ChipButton] look "row" has no tint: color is ignored.');
	}
	// The count is appended to the name: to the caller's aria-label, else to the text content. Content that is not plain text (elements) keeps naming the chip and a visually hidden ", <count>" follows it.
	const givenName = textOf('ChipButton', 'aria-label', rest['aria-label']) ?? (typeof children === 'string' || typeof children === 'number' ? String(children) : undefined);
	const countedName = counted !== undefined && givenName !== undefined ? `${givenName}, ${counted}` : undefined;
	// An unknown color (e.g. 'gray') is reported and draws the default palette: the lookup answers only for a name of the list, never for an inherited key.
	warnUnknownChoice('ChipButton', 'color', color, CHIP_COLOR_CLASSES);
	// A row has no palette: its active look is the default one.
	const colors = !isRow && typeof color === 'string' && Object.prototype.hasOwnProperty.call(CHIP_COLOR_CLASSES, color) ? CHIP_COLOR_CLASSES[color] : DEFAULT_CHIP_COLORS;
	const shapeClass = shape === 'pill' && !isRow ? 'rounded-full' : 'rounded';
	// An explicit `color` still wins when strong is asked for: a caller that named a palette meant
	// that palette. Strong only replaces the default tint.
	const strongActive = emphasis === 'strong' && (isRow || !color);
	warnUnknownChoice('ChipButton', 'tone', tone, TONE_CLASSES);
	const tonePicked = !isRow && tone !== undefined && Object.prototype.hasOwnProperty.call(TONE_CLASSES, tone) ? tone : undefined;
	const stateClasses = active === true
		? (strongActive ? STRONG_ACTIVE : colors.active)
		: isRow ? ROW_RESTING : tonePicked ? TONE_CLASSES[tonePicked] : colors.inactive;
	return (
		<Button
			// `chip`, not `ghost`: ghost names a text colour and a border colour, and both collided with
			// the palette below. See the chip variant in _Button.tsx.
			variant="chip"
			// chipBaseClass below owns padding/font-size - size="none" avoids a double geometry source.
			size="none"
			onClick={onClick}
			className={[
				chipBaseClass,
				shapeClass,
				stateClasses,
				lookClasses,
				wide && 'w-full',
				// size="none" gives no gap: the icon needs one before the label.
				(iconNode || trailingNode || counted !== undefined) && 'gap-1',
				className,
			]
				.filter(Boolean)
				.join(' ')}
			tooltipClassName={wide ? 'w-full' : undefined}
			aria-pressed={active}
			data-tone={tonePicked}
			{...validatedDataAttributes('ChipButton', data)}
			{...rest}
			aria-label={countedName ?? rest['aria-label']}
			aria-haspopup={popupAttribute('ChipButton', popup)}
			aria-expanded={expanded}
			aria-controls={textOf('ChipButton', 'ariaControls', ariaControls)}
			ref={buttonRef('ChipButton', elementRef)}
		>
			{iconNode}
			{children}
			{trailingNode}
			{counted !== undefined && (
				<>
					{countedName === undefined && <span className="sr-only">{`, ${counted}`}</span>}
					{countBadgeNode(counted)}
				</>
			)}
		</Button>
	);
}
