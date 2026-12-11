import React from 'react';
import { lockedIconSize, useButtonContext } from './buttonContext.js';
import { Button } from './_Button.js';
import type { ButtonProps } from './_Button.js';
import { Badge } from '../display/Badge.js';
import { renderIconProp } from '../display/renderIconProp.js';
import { Tooltip } from '../overlay/Tooltip.js';

export interface IconButtonProps extends Omit<ButtonProps, 'children' | 'size'> {
	/** The icon: a name (the list of `Badge` and `Section`) from a DSL page, or an element from React. @iconProp */
	icon: React.ReactNode;
	'aria-label': string;
	size?: 'icon' | 'icon-field' | 'icon-sm' | 'icon-xs';
	/** A text longer than the aria-label, shown in the tooltip card instead of it; it then also describes the button. `false` shows no tooltip card at all (the button sits in something that already labels it, or owns its hover). */
	tooltip?: string | false;
	/** A count on the top-right corner (notices, active filters); the name of the button then reads "<label>, <count>". Nothing is drawn for 0 or an empty text. A short text such as "9+" is allowed. */
	badge?: number | string;
	/** Makes the button a toggle: `aria-pressed` says whether its panel or mode is on, and the button is tinted while it is. A rail of buttons where one shows its panel. Leave it out for a plain action. */
	pressed?: boolean;
}

// Full class name: Tailwind reads the source text.
const PRESSED_CLASS = 'bg-primary-light text-primary';

/**
 * Icon-only button wrapper. Requires aria-label for accessibility.
 * Always renders as ghost by default -- container defaultVariant context is intentionally shadowed.
 * @registryCategory atomic
 * @registryTags button icon action-bar-item
 */
export function IconButton({
	icon,
	'aria-label': ariaLabel,
	size,
	variant = 'ghost',
	tooltip,
	badge,
	pressed,
	className,
	...rest
}: IconButtonProps) {
	// Inside a container that owns the size (ActionBar...) an icon button takes that scale, so a row never mixes a big icon with small buttons.
	const resolvedSize = size ?? lockedIconSize(useButtonContext()) ?? 'icon';
	const counted = badge !== undefined && badge !== 0 && badge !== '';
	const name = counted ? `${ariaLabel}, ${badge}` : ariaLabel;
	const plain = (
		<Button size={resolvedSize} variant={variant} aria-label={name} aria-pressed={pressed} className={pressed === true ? [className, PRESSED_CLASS].filter(Boolean).join(' ') : className} {...rest}>
			{renderIconProp(icon, `IconButton "${ariaLabel}"`)}
		</Button>
	);
	// The count sits beside the button, not inside it: the icon stays centred and the name is read from the label alone.
	const button = counted ? (
		<span className="relative inline-flex">
			{plain}
			<span aria-hidden="true" className="pointer-events-none absolute -right-1 -top-1">
				<Badge label={badge} variant="danger" size="xs" />
			</span>
		</span>
	) : (
		plain
	);
	// A title given by the caller is the dsl-ui tooltip of the button (Button draws it). Otherwise the label is the tooltip: the same text is
	// already the accessible name, so the tooltip does not describe the button a second time; a longer `tooltip` does.
	return rest.title !== undefined || tooltip === false ? (
		button
	) : (
		<Tooltip content={tooltip ?? ariaLabel} describe={tooltip !== undefined}>
			{button}
		</Tooltip>
	);
}
