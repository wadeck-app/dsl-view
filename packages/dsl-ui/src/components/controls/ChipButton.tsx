import React from 'react';

import { warnUnknownChoice } from '@dsl-ui/utils/warnUnknownChoice.js';
import { type ChipColor, CHIP_COLOR_CLASSES, DEFAULT_CHIP_COLORS } from '@dsl-ui/utils/chipColors.js';
import { renderIconProp } from '../display/renderIconProp.js';
import { Button } from './_Button.js';

export interface ChipButtonProps {
	/** Whether the chip is on. Leave it out for a chip that is not a toggle (a label that acts): it then has no pressed state and the resting look. */
	active?: boolean;
	color?: ChipColor;
	/** Tints the RESTING chip as a warning or an error (a blocked or failed state shown as a chip, not a filter). An active chip keeps its active look. Unset: the neutral chip. */
	tone?: 'warning' | 'danger';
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
	 * to be readable at a glance. The subtle active fill is `bg-gray-100`, which against a white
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
}

const chipBaseClass = 'border px-2.5 py-0.5 text-xs leading-4 font-medium transition-colors cursor-pointer';

// Reuses the same token as the primary button, so a selected chip and a primary action cannot
// drift to different blues.
// Full class names: Tailwind reads source text.
const TONE_CLASSES = {
	warning: 'border-warning bg-warning-bg text-warning-text hover:opacity-80',
	danger: 'border-danger bg-danger-bg text-danger hover:opacity-80',
} as const;

const STRONG_ACTIVE = 'border-transparent bg-[var(--color-primary-solid)] text-primary-ink hover:bg-[var(--color-primary-solid-hover)]';

/**
 * @registryCategory disposition
 * @registryTags chip filter toggle
 */
export function ChipButton({
	active,
	color,
	tone,
	onClick,
	children,
	shape = 'pill',
	emphasis = 'subtle',
	icon,
	className = '',
	...rest
}: ChipButtonProps) {
	const iconNode = renderIconProp(icon, 'ChipButton', 'h-3.5 w-3.5 shrink-0');
	// Guard: unknown color keys (e.g. 'gray') fall back to default palette
	const colors = (color && CHIP_COLOR_CLASSES[color]) ? CHIP_COLOR_CLASSES[color] : DEFAULT_CHIP_COLORS;
	const shapeClass = shape === 'pill' ? 'rounded-full' : 'rounded';
	// An explicit `color` still wins when strong is asked for: a caller that named a palette meant
	// that palette. Strong only replaces the default tint.
	const strongActive = emphasis === 'strong' && !color;
	warnUnknownChoice('ChipButton', 'tone', tone, TONE_CLASSES);
	const tonePicked = tone !== undefined && Object.prototype.hasOwnProperty.call(TONE_CLASSES, tone) ? tone : undefined;
	const stateClasses = active === true
		? (strongActive ? STRONG_ACTIVE : colors.active)
		: tonePicked ? TONE_CLASSES[tonePicked] : colors.inactive;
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
				// size="none" gives no gap: the icon needs one before the label.
				iconNode && 'gap-1',
				className,
			]
				.filter(Boolean)
				.join(' ')}
			aria-pressed={active}
			data-tone={tonePicked}
			{...rest}
		>
			{iconNode}
			{children}
		</Button>
	);
}
