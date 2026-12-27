import React from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { classFor } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';
import { TEXT_TONE_CLASSES, type TextTone } from '@dsl-ui/utils/colors/toneClasses.js';
import { iconComponentByName } from './iconByName.js';

export interface IconProps {
	/** The icon, by name: the same list as the `icon` of `Button` and `Badge`. An unknown name is reported with the supported names and nothing is drawn. @iconProp */
	name: string;
	/** `xs` 12px, `sm` 14px (default, the size of the icons of a button), `md` 16px. */
	size?: 'xs' | 'sm' | 'md';
	/**
	 * What the icon says, for a screen reader (`Done`, `Locked`): the icon is then an image with that name. Without it the icon is
	 * decorative and hidden from assistive technology, so the text or the control next to it must carry the meaning.
	 */
	label?: string;
	/**
	 * Keeps the room of the icon and does not show it (visibility hidden, hidden from assistive technology): the check column of a menu where only the
	 * chosen item shows its mark, so the labels stay aligned. A `label` is not exposed then, and is reported.
	 */
	invisible?: boolean;
	/**
	 * Colour of the icon, the same names as the `tone` of `Text` (`muted`, `success`, `warning`, `danger`, `default`): a status shown by shape
	 * and colour (done, failed, waiting). Without it the icon takes the text colour around it. Colour never carries the meaning alone: give the
	 * icon a `label` or put the status in words next to it.
	 */
	tone?: TextTone;
	/** Turns the icon (a running state, with the `rotate-cw` or `loader` name); it stays still when the user asked for reduced motion. Default false. */
	spin?: boolean;
}

// Full class names: Tailwind reads the source text. Without a tone the icon sets no colour: it takes the text colour around it (currentColor).
const SIZE_CLASSES: Record<NonNullable<IconProps['size']>, string> = {
	xs: 'h-3 w-3 shrink-0',
	sm: 'h-3.5 w-3.5 shrink-0',
	md: 'h-4 w-4 shrink-0',
};

const ICON_TONE_CLASSES: Record<TextTone | 'inherit', string> = { inherit: '', ...TEXT_TONE_CLASSES };

/**
 * A single icon by name, in the colour of the text around it. Decorative unless it has a `label`. The icon vocabulary is the shared
 * one (`iconByName`): a name a view can write for a `Button` or a `Badge` works here.
 *
 * @registryCategory atomic
 * @registryTags icon
 */
export function Icon({ name, size = 'sm', label, invisible = false, tone, spin = false }: IconProps) {
	if (typeof name !== 'string' || name === '') {
		reportAuthoringMistake(`[Icon] name is required: an icon name (see the icon list of Button) is expected but received ${name === '' ? 'an empty text' : name === undefined || name === null ? String(name) : Array.isArray(name) ? 'a list' : typeof name}. Nothing is drawn.`, console.error);
		return null;
	}
	const Glyph = iconComponentByName(name, 'Icon');
	if (!Glyph) {
		return null;
	}
	const className = [
		classFor('Icon', 'size', size, SIZE_CLASSES, 'sm'),
		classFor('Icon', 'tone', tone, ICON_TONE_CLASSES, 'inherit'),
		spin === true && 'animate-spin motion-reduce:animate-none',
	]
		.filter(Boolean)
		.join(' ');
	const picture = <Glyph className={className} aria-hidden="true" />;
	if (invisible === true) {
		if (label !== undefined && label !== null && label !== '') {
			reportAuthoringMistake('[Icon] label is not exposed while invisible: the icon is hidden from assistive technology. Remove one of them.');
		}
		return (
			<span aria-hidden="true" className="invisible inline-flex">
				{picture}
			</span>
		);
	}
	if (label === undefined || label === null || label === '') {
		return picture;
	}
	if (typeof label !== 'string') {
		reportAuthoringMistake(`[Icon] label expects a text but received ${Array.isArray(label) ? 'a list' : typeof label}: the icon stays decorative.`);
		return picture;
	}
	return (
		<span role="img" aria-label={label} className="inline-flex">
			{picture}
		</span>
	);
}
