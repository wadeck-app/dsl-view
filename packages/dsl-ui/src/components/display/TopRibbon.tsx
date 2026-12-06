import React from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/devDiagnostics.js';
import { classFor } from '@dsl-ui/utils/warnUnknownChoice.js';
import { iconComponentByName } from './iconByName.js';
import type { IconComponent, IconName } from './iconByName.js';

/** Same names as `Badge.variant`. */
export type TopRibbonVariant = 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info';

export interface TopRibbonProps {
	/** The text of the ribbon (a kind, a status: "Cron"). */
	label: string;
	/** Drawn before the label; decorative (the label carries the meaning): a Lucide component, or an icon name when written in YAML. */
	icon?: IconComponent | IconName;
	/** Same names as `Badge.variant`, subtle look. Default `default` (neutral). */
	variant?: TopRibbonVariant;
	/** Colour classes of the host (background and text tokens) added after the variant, for a palette the variants do not cover. Shape and position stay the component's. */
	className?: string;
	/** Native tooltip. */
	title?: string;
}

// @formatter:off
const VARIANT_CLASS: Record<TopRibbonVariant, string> = {
	default: 'bg-muted-bg text-muted',
	primary: 'bg-primary-light text-primary',
	success: 'bg-success-bg text-success-text',
	warning: 'bg-warning-bg text-warning-text',
	danger:  'bg-danger-bg text-danger-text',
	info:    'bg-info-bg text-info-text',
};
// @formatter:on

// h-4 with a pinned leading-4: the ribbon is exactly 16px high whatever the host does to `text-xs`.
const RIBBON_CLASS = 'absolute top-0 left-1/2 -translate-x-1/2 inline-flex h-4 items-center gap-1 rounded-b px-1.5 text-xs leading-4 font-medium whitespace-nowrap';

// A TSX caller passes a component, a YAML node an icon name. Anything else (a map, a number) would reach React as an invalid element type and crash the page.
function resolveIcon(icon: unknown): IconComponent | undefined {
	if (icon === undefined || icon === null || icon === '') {
		return undefined;
	}
	if (typeof icon === 'string') {
		return iconComponentByName(icon, 'TopRibbon.icon');
	}
	if (typeof icon === 'function' || (typeof icon === 'object' && '$$typeof' in icon)) {
		return icon as IconComponent;
	}
	reportAuthoringMistake(`[TopRibbon] icon expects an icon name or an icon component but received ${Array.isArray(icon) ? 'a list' : typeof icon === 'object' ? 'a map' : typeof icon}: no icon is shown.`, console.error);
	return undefined;
}

/**
 * A small label that hangs, centred, from the top border of its container. The container must be `relative` and leave 16px (`pt-4`) of top
 * padding free: the ribbon is 16px high, so the first row of the container starts right under it and nothing is covered. The ribbon is
 * out of the flow and does not size its container.
 *
 * @registryCategory atomic
 * @registryTags ribbon label badge edge tag kind
 */
export function TopRibbon({ label, icon, variant = 'default', className, title }: TopRibbonProps) {
	const Icon = resolveIcon(icon);
	return (
		<span
			data-top-ribbon=""
			title={title}
			className={`${RIBBON_CLASS} ${classFor('TopRibbon', 'variant', variant, VARIANT_CLASS, 'default')}${className === undefined ? '' : ` ${className}`}`}
		>
			{Icon && <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />}
			<span>{label}</span>
		</span>
	);
}
