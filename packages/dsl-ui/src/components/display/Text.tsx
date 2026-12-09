import React, { useEffect, useState } from 'react';

import { reportAuthoringError } from '@dsl-ui/utils/devDiagnostics.js';
import { classFor } from '@dsl-ui/utils/warnUnknownChoice.js';
import { Tooltip } from '../overlay/Tooltip.js';
import { renderInlineCode } from './inlineCode.js';

export interface TextProps {
	/**
	 * The words of the run. With `children` it is the leading words, the children follow it in the same inline run; an empty string
	 * is fine for a sentence that starts with a child.
	 */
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
	 * The widest a truncated run may grow: 4xs 96px, 3xs 128px, 2xs 160px, xs 320px, sm 384px, md 448px, lg 512px, xl 576px. Only meaningful with
	 * `truncate`; without it the value is ignored and reported.
	 */
	maxWidth?: '4xs' | '3xs' | '2xs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl';
	/**
	 * Inline pieces that follow `text` in the same run: a sentence mixing plain words and monospace names
	 * (`text: "Run "`, then a Text with `mono`, then a Text with `text: " first"`). Only `Text` goes here. With `truncate` the whole run is cut
	 * and the tooltip is the plain text of the run. A child keeps its own tone, size and mono: it does not inherit the tone of this Text.
	 * @slot tag:inline-text
	 */
	children?: React.ReactNode;
	/**
	 * Makes the run a polite status region (`role="status"`, `aria-live="polite"`): a change of the text is announced without taking
	 * the focus (a sentence that appears after a failed refresh, a result line). Put it on a Text that is on the page before its text
	 * changes: a region added together with its text is often not announced. Same meaning as `live` on `VerticalTimeline`. Default false.
	 */
	live?: boolean;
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
// The three small steps are arbitrary values: Tailwind's own max-w-3xs / max-w-2xs are 256px / 288px, not 128px / 160px.
const MAX_WIDTH_CLASSES: Record<NonNullable<TextProps['maxWidth']>, string> = {
	'4xs': 'max-w-[96px]',
	'3xs': 'max-w-[128px]',
	'2xs': 'max-w-[160px]',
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
 * @registryTags text muted mono code inline inline-text
 */
export function Text({ text, children, tone = 'default', size = 'inherit', mono = false, inlineCode = false, truncate = false, maxWidth, live = false }: TextProps) {
	// The measured element is kept in state: it is replaced when the tooltip wrapper appears or goes away.
	const [element, setElement] = useState<HTMLSpanElement | null>(null);
	const [cut, setCut] = useState(false);
	// The plain text of the run, read from the element when it is measured (children are nodes: they are not stringified).
	const [plain, setPlain] = useState('');
	const hasChildren = React.Children.toArray(children).length > 0;

	useEffect(() => {
		if (!truncate || element === null) {
			setCut(false);
			return;
		}
		const measure = () => {
			setCut(element.scrollWidth > element.clientWidth);
			setPlain(element.textContent ?? '');
		};
		measure();
		// jsdom and very old engines have no ResizeObserver: the text is then measured once.
		if (typeof ResizeObserver === 'undefined') {
			return;
		}
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	}, [truncate, element, text, children]);

	const words = text;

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
		<span ref={truncate ? setElement : undefined} className={classes} role={live ? 'status' : undefined} aria-live={live ? 'polite' : undefined}>
			{inlineCode ? renderInlineCode(words) : words}
			{children}
		</span>
	);
	if (truncate && cut) {
		// The tooltip is the dsl-ui one, never the native title attribute.
		return (
			<Tooltip content={hasChildren ? plain : words} className={hasWidth ? 'min-w-0' : 'w-full min-w-0'}>
				{run}
			</Tooltip>
		);
	}
	return run;
}
