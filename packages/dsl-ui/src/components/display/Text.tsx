import React, { useEffect, useState } from 'react';

import { reportAuthoringError } from '@dsl-ui/utils/devDiagnostics.js';
import { classFor } from '@dsl-ui/utils/warnUnknownChoice.js';
import { Tooltip } from '../overlay/Tooltip.js';
import { renderInlineCode } from './inlineCode.js';

export interface TextProps {
	text: string;
	/** Colour of the text. `muted` is the secondary text of a row (a timestamp, a hint). */
	tone?: 'default' | 'muted' | 'danger' | 'success';
	/** `inherit` keeps the size of the surrounding text. */
	size?: 'inherit' | 'xs' | 'sm';
	/** Monospace: identifiers, hashes, paths, commands. */
	mono?: boolean;
	/** Shows the `backtick` pieces of the text in monospace (a command, a file name inside a sentence). Not markdown: no other form. Default false. */
	inlineCode?: boolean;
	/**
	 * Keeps the text on one line and cuts it with an ellipsis when it does not fit (a table cell, a key list). The whole
	 * text then shows in a tooltip, only when it is actually cut. Without `maxWidth` the run fills its container. Default false.
	 */
	truncate?: boolean;
	/**
	 * The widest a truncated run may grow: xs 320px, sm 384px, md 448px, lg 512px, xl 576px. Only meaningful with
	 * `truncate`; without it the value is ignored and reported.
	 */
	maxWidth?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

const TONE_CLASSES: Record<NonNullable<TextProps['tone']>, string> = {
	default: 'text-content',
	muted: 'text-muted',
	danger: 'text-danger',
	success: 'text-success',
};

const SIZE_CLASSES: Record<NonNullable<TextProps['size']>, string> = {
	inherit: '',
	xs: 'text-xs',
	sm: 'text-sm',
};

// Full class names: Tailwind reads the source text.
const MAX_WIDTH_CLASSES: Record<NonNullable<TextProps['maxWidth']>, string> = {
	xs: 'max-w-xs',
	sm: 'max-w-sm',
	md: 'max-w-md',
	lg: 'max-w-lg',
	xl: 'max-w-xl',
};

/**
 * Inline run of text with a tone, a size and optionally monospace. It sits inside a sentence or next to other
 * atoms; it adds no block, no padding. With `truncate` it stays on one line, cut with an ellipsis, and the full text shows
 * in a tooltip when (and only when) it is cut.
 *
 * @registryCategory atomic
 * @registryTags text muted mono code inline
 */
export function Text({ text, tone = 'default', size = 'inherit', mono = false, inlineCode = false, truncate = false, maxWidth }: TextProps) {
	// The measured element is kept in state: it is replaced when the tooltip wrapper appears or goes away.
	const [element, setElement] = useState<HTMLSpanElement | null>(null);
	const [cut, setCut] = useState(false);

	useEffect(() => {
		if (!truncate || element === null) {
			setCut(false);
			return;
		}
		const measure = () => setCut(element.scrollWidth > element.clientWidth);
		measure();
		// jsdom and very old engines have no ResizeObserver: the text is then measured once.
		if (typeof ResizeObserver === 'undefined') {
			return;
		}
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	}, [truncate, element, text]);

	if (!truncate && maxWidth !== undefined && maxWidth !== null) {
		reportAuthoringError(`[Text] maxWidth "${String(maxWidth)}" is ignored: it only applies together with truncate. Add truncate: true, or remove maxWidth.`);
	}
	const hasWidth = truncate && maxWidth !== undefined && maxWidth !== null;
	const truncateClasses = !truncate
		? ''
		: hasWidth
			? `inline-block min-w-0 align-bottom truncate ${classFor('Text', 'maxWidth', maxWidth, MAX_WIDTH_CLASSES, 'xl')}`
			: 'block min-w-0 truncate';
	const classes = [
		classFor('Text', 'tone', tone, TONE_CLASSES, 'default'),
		classFor('Text', 'size', size, SIZE_CLASSES, 'inherit'),
		mono ? 'font-mono' : '',
		truncateClasses,
	]
		.filter(Boolean)
		.join(' ');
	const run = (
		<span ref={truncate ? setElement : undefined} className={classes}>
			{inlineCode ? renderInlineCode(text) : text}
		</span>
	);
	if (truncate && cut) {
		// The tooltip is the dsl-ui one, never the native title attribute.
		return (
			<Tooltip content={text} className={hasWidth ? 'min-w-0' : 'w-full min-w-0'}>
				{run}
			</Tooltip>
		);
	}
	return run;
}
