import React from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { classFor } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';
import { BADGE_SUBTLE_CLASSES } from '@dsl-ui/components/display/labels/Badge.js';
import type { BadgeVariant } from '@dsl-ui/components/display/labels/Badge.js';
import { resolveIconProp } from '@dsl-ui/components/display/icons/iconByName.js';
import { Tooltip } from '@dsl-ui/components/overlay/Tooltip.js';
import type { IconComponent, IconName } from '@dsl-ui/components/display/icons/iconByName.js';

/** The fields of a Card ribbon, as they are props of the card (`ribbonLabel`...): flat, so the page compiler checks each one. */
export interface CardRibbonFields {
	label: string | undefined;
	icon: IconComponent | IconName | undefined;
	variant: BadgeVariant | undefined;
	className: string | undefined;
	title: string | undefined;
}

// The ribbon is exactly 16px high (h-4 with a pinned leading-4, whatever the host does to `text-xs`) and the row it hangs in is h-4 too: one constant.
const RIBBON_HEIGHT = 'h-4';
const ROW_CLASS = `relative ${RIBBON_HEIGHT} shrink-0`;
const RIBBON_CLASS = `absolute top-0 left-1/2 -translate-x-1/2 inline-flex ${RIBBON_HEIGHT} items-center gap-1 rounded-b px-1.5 text-xs leading-4 font-medium whitespace-nowrap`;

// The text- classes that are not a colour (size, alignment, wrapping): a className that carries one of them does not replace the variant's text colour.
const TEXT_NOT_A_COLOUR = /^text-(xs|sm|base|lg|[2-9]?xl|left|center|right|justify|start|end|wrap|nowrap|balance|pretty|ellipsis|clip)$/;
const isBackground = (token: string): boolean => /^bg-/.test(token.replace(/^[^:]*:/, ''));
const isTextColour = (token: string): boolean => {
	const bare = token.replace(/^[^:]*:/, '');
	return bare.startsWith('text-') && !TEXT_NOT_A_COLOUR.test(bare);
};

/**
 * The variant's colour classes without the ones the caller's `className` replaces. With Tailwind the order of the class names in the attribute
 * decides nothing (the stylesheet order does, and it differs between a dev server and a built shell), so a colour the caller gives must be the only one:
 * a `bg-` class replaces the variant's background, a `text-` colour replaces its text colour. Variants and states (`hover:`) are not looked at.
 */
export function ribbonColourClasses(variantClasses: string, className: string | undefined): string {
	if (className === undefined) {
		return variantClasses;
	}
	const given = className.split(/\s+/).filter(token => token !== '');
	const dropBackground = given.some(token => !token.includes(':') && isBackground(token));
	const dropText = given.some(token => !token.includes(':') && isTextColour(token));
	return variantClasses
		.split(/\s+/)
		.filter(token => !(dropBackground && isBackground(token)) && !(dropText && isTextColour(token)))
		.join(' ');
}

/**
 * The row of a Card that holds its ribbon: positioned, 16px high, above the content, so the ribbon covers nothing and needs no padding from
 * the caller. Nothing when the card has no `ribbonLabel`.
 */
export function CardRibbonRow({ label, icon, variant, className, title }: CardRibbonFields): React.ReactElement | null {
	if (label === undefined) {
		// The other ribbon props only decorate the label: given alone they would silently draw nothing.
		if (icon !== undefined || variant !== undefined || className !== undefined || title !== undefined) {
			reportAuthoringMistake('[Card] ribbonIcon, ribbonVariant, ribbonTitle and ribbonClassName need a ribbonLabel: no ribbon is shown.', console.error);
		}
		return null;
	}
	if (typeof label !== 'string' || label.trim() === '') {
		reportAuthoringMistake('[Card] ribbonLabel must be a non-empty text: no ribbon is shown.', console.error);
		return null;
	}
	const Icon = resolveIconProp(icon, 'Card.ribbonIcon');
	const body = (
		<>
			{Icon && <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />}
			<span>{label}</span>
		</>
	);
	return (
		<div className={ROW_CLASS}>
			<span
				data-top-ribbon=""
				className={`${RIBBON_CLASS} ${ribbonColourClasses(classFor('Card', 'ribbonVariant', variant ?? 'default', BADGE_SUBTLE_CLASSES, 'default'), className)}${className === undefined ? '' : ` ${className}`}`}
			>
				{title === undefined ? (
					body
				) : (
					// The ribbon is absolutely placed: the tooltip wraps its content, so the placement classes stay on the ribbon itself.
					<Tooltip content={title}>
						<span className="inline-flex items-center gap-1">{body}</span>
					</Tooltip>
				)}
			</span>
		</div>
	);
}
