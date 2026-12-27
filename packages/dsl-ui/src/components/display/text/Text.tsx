import React, { useEffect, useState } from 'react';

import { reportAuthoringError, reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { classFor } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';
import { dataAttributes } from '@dsl-ui/utils/stack/dataAttributes.js';
import { TEXT_TONE_CLASSES } from '@dsl-ui/utils/colors/toneClasses.js';
import { Tooltip } from '@dsl-ui/components/overlay/Tooltip.js';
import { renderInlineCode } from './inlineCode.js';

export interface TextProps {
	/**
	 * The words of the run. With `children` it is the leading words, the children follow it in the same inline run; an empty string
	 * is fine for a sentence that starts with a child.
	 */
	text: string;
	/** Colour of the text. `muted` is the secondary text of a row (a timestamp, a hint). */
	tone?: 'default' | 'muted' | 'danger' | 'success' | 'warning' | 'info' | 'inherit';
	/** `inherit` keeps the size of the surrounding text; `base` is 16px and `lg` 18px, for a run that is the main text of its block. */
	size?: 'inherit' | 'xs' | 'sm' | 'base' | 'lg';
	/** Weight of the letters: `medium`, `semibold` or `bold`. Without it the weight is inherited from the surrounding text. */
	weight?: 'medium' | 'semibold' | 'bold';
	/**
	 * Where a long run may break. `words` breaks a long word at the edge of its container, `anywhere` breaks between any two characters
	 * (a path, a hash, a command), `never` keeps the run on one line, `preserve` keeps the line breaks and the spaces of the text (a log line, a multi-line note) while it still wraps and breaks a long word. Without it the browser's own behaviour applies. Contradicts `truncate`:
	 * both together are reported and `truncate` wins.
	 */
	wrap?: 'words' | 'anywhere' | 'fit' | 'never' | 'preserve';
	/** The id of the element that describes this run. A `Tooltip` around the run sets it itself; set it only to point at your own description. */
	'aria-describedby'?: string;
	/** Monospace: identifiers, hashes, paths, commands. */
	mono?: boolean;
	/** Slanted letters: an event, a quoted aside. */
	italic?: boolean;
	/** Shows the `backtick` pieces of the text in monospace (a command, a file name inside a sentence). Not markdown: no other form. Default false. */
	inlineCode?: boolean;
	/**
	 * Keeps the text on one line and cuts it with an ellipsis when it does not fit (a table cell, a key list). The whole
	 * text then shows in a tooltip, only when it is actually cut. Without `maxWidth` the run fills its container. Default false.
	 */
	truncate?: boolean;
	/**
	 * What the tooltip of a cut `truncate` run says: a string replaces the full text (a line that says more than the cut part), `false` draws no tooltip (a
	 * `Tooltip` around the run already owns it). Unset: the full text. Only meaningful with `truncate`; without it the value is ignored and reported.
	 */
	tooltip?: string | false;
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
	 * changes: a region added together with its text is often not announced. Same meaning as `live` on `VerticalTimeline`. `live: assertive` makes it an alert (`role="alert"`, interrupts): for a failure the person must hear now. Default false.
	 */
	live?: boolean | 'assertive';
	/** The run is a heading of this level, 1 to 6 (`role="heading"` and `aria-level`): the name of a session in a header line, a title that is not a Section or a PageHeader. The look stays that of `size` and `weight`. Another value is reported and ignored. Not with `live`. */
	heading?: 1 | 2 | 3 | 4 | 5 | 6;
	/** Only assistive technology gets the text: it is in the page but takes no room on screen (`sr-only`), for a status or an error announced without a visible line. Combine it with `live`. Default false. */
	visuallyHidden?: boolean;
	/** Digits of one width (`tabular-nums`), so a number that changes (a count, a duration) does not move what sits next to it. Default false. */
	tabular?: boolean;
	/**
	 * Keeps at least this room, in characters of the font (`8ch`, `10ch`, `12ch`, `16ch`), so a word that changes (a state: `sent`, `delivered`)
	 * does not move its neighbours. The run becomes an inline box. Without it the run is as wide as its text.
	 */
	reserve?: '8ch' | '10ch' | '12ch' | '16ch';
	/**
	 * Puts the run in the tab order with a visible focus ring, for a run that carries a `Tooltip` the keyboard must be able to open (a state
	 * word, an abbreviation). Leave it off for plain text: a tab stop that does nothing is noise. Default false.
	 */
	focusable?: boolean;
	/** Draws the run as a block of its own (a line of text under another) instead of inline. `truncate` is already a block. Not used with `reserve` (reported). Default false. */
	block?: boolean;
	/** Data attributes written on the run (`{ kind: 'job' }` gives `data-kind="job"`), for a host that finds it again. Same as `data` on `Badge`. */
	data?: Record<string, string | number | boolean>;
}

// The shared tones, plus `inherit`: a run inside a banner, a link or a button keeps the colour of what surrounds it.
const TEXT_TONES: Record<NonNullable<TextProps['tone']>, string> = { ...TEXT_TONE_CLASSES, inherit: 'text-inherit' };

const SIZE_CLASSES: Record<NonNullable<TextProps['size']>, string> = {
	inherit: '',
	xs: 'text-xs',
	sm: 'text-sm',
	base: 'text-base',
	lg: 'text-lg',
};

// Full class names: Tailwind reads the source text. No entry for "none": a run without a weight or a wrap carries no class.
const WEIGHT_CLASSES: Record<NonNullable<TextProps['weight']>, string> = {
	medium: 'font-medium',
	semibold: 'font-semibold',
	bold: 'font-bold',
};

const WRAP_CLASSES: Record<NonNullable<TextProps['wrap']>, string> = {
	// whitespace-normal: a run that asks to wrap wins over a no-wrap inherited from its parent (a ListRow or a chip is drawn by a button, which sets white-space: nowrap).
	words: 'whitespace-normal break-words',
	anywhere: 'whitespace-normal break-all',
	// Breaks a long word (a command, a path) only where it does not fit; `anywhere` breaks at every character.
	fit: 'whitespace-normal [overflow-wrap:anywhere]',
	never: 'whitespace-nowrap',
	preserve: 'whitespace-pre-wrap break-words',
};

// The class of an optional closed choice. Nothing (`undefined`, `null`) is no class; a value outside the list is reported once and
// gives no class either, so a typo never shows up as a class called "undefined".
function optionalClassFor(prop: string, value: unknown, map: Readonly<Record<string, string>>): string {
	if (value === undefined || value === null) {
		return '';
	}
	if (typeof value === 'string' && Object.prototype.hasOwnProperty.call(map, value)) {
		return map[value]!;
	}
	reportAuthoringMistake(`[Text] unknown ${prop} "${String(value)}": no ${prop} is applied. Allowed values: ${Object.keys(map).join(', ')}.`);
	return '';
}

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

// Full class names: Tailwind reads the source text.
const RESERVE_CLASSES: Record<NonNullable<TextProps['reserve']>, string> = {
	'8ch': 'inline-block min-w-[8ch]',
	'10ch': 'inline-block min-w-[10ch]',
	'12ch': 'inline-block min-w-[12ch]',
	'16ch': 'inline-block min-w-[16ch]',
};

const FOCUSABLE_CLASSES = 'rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/**
 * Inline run of text with a tone, a size and optionally monospace. It sits inside a sentence or next to other
 * atoms; it adds no block, no padding. With `truncate` it stays on one line, cut with an ellipsis, and the full text shows
 * in a tooltip when (and only when) it is cut.
 *
 * @registryCategory atomic
 * @registryTags text muted mono code inline inline-text
 */
export function Text({ text, children, tone = 'default', size = 'inherit', weight, wrap, mono = false, italic = false, inlineCode = false, truncate = false, tooltip, maxWidth, live = false, tabular = false, reserve, focusable = false, block = false, visuallyHidden = false, heading, data, 'aria-describedby': describedBy }: TextProps) {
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
	if (truncate && wrap !== undefined && wrap !== null) {
		reportAuthoringError(`[Text] wrap "${String(wrap)}" is ignored: truncate keeps the run on one line and cuts it. Remove truncate, or remove wrap.`);
	}
	if (block && reserve !== undefined && reserve !== null) {
		reportAuthoringError('[Text] block is ignored with reserve: the reserved box is an inline box. Remove one of them.');
	}
	const headingLevel = heading === undefined ? undefined : [1, 2, 3, 4, 5, 6].includes(heading) ? heading : undefined;
	if (heading !== undefined && headingLevel === undefined) {
		reportAuthoringError(`[Text] heading "${String(heading)}" is ignored: the levels are 1 to 6.`);
	}
	if (headingLevel !== undefined && live) {
		reportAuthoringError('[Text] heading is ignored with live: a status region cannot also be a heading. Remove one of them.');
	}
	const hasWidth = truncate && maxWidth !== undefined && maxWidth !== null;
	if (!truncate && tooltip !== undefined) {
		reportAuthoringError('[Text] tooltip is ignored: it only applies together with truncate. Add truncate: true, or remove tooltip.');
	}
	if (truncate && tooltip !== undefined && tooltip !== false && typeof tooltip !== 'string') {
		reportAuthoringError(`[Text] tooltip must be a string or false; got ${JSON.stringify(tooltip)}, the full text is used.`);
	}
	const tooltipText = typeof tooltip === 'string' ? tooltip : hasChildren ? plain : words;
	const truncateClasses = !truncate
		? ''
		: hasWidth
			? `inline-block min-w-0 align-bottom truncate ${classFor('Text', 'maxWidth', maxWidth, MAX_WIDTH_CLASSES, 'xl')}`
			: 'block min-w-0 truncate';
	const classes = [
		classFor('Text', 'tone', tone, TEXT_TONES, 'default'),
		classFor('Text', 'size', size, SIZE_CLASSES, 'inherit'),
		optionalClassFor('weight', weight, WEIGHT_CLASSES),
		// truncate wins over wrap (reported above).
		truncate ? '' : optionalClassFor('wrap', wrap, WRAP_CLASSES),
		mono ? 'font-mono' : '',
		italic ? 'italic' : '',
		tabular ? 'tabular-nums' : '',
		optionalClassFor('reserve', reserve, RESERVE_CLASSES),
		focusable ? FOCUSABLE_CLASSES : '',
		visuallyHidden ? 'sr-only' : '',
		block && !truncate && (reserve === undefined || reserve === null) ? 'block' : '',
		truncateClasses,
	]
		.filter(Boolean)
		.join(' ');
	const run = (
		<span ref={truncate ? setElement : undefined} className={classes} tabIndex={focusable ? 0 : undefined} aria-describedby={describedBy} role={live === 'assertive' ? 'alert' : live ? 'status' : headingLevel === undefined ? undefined : 'heading'} aria-level={live || headingLevel === undefined ? undefined : headingLevel} aria-live={live === 'assertive' ? 'assertive' : live ? 'polite' : undefined} {...dataAttributes(data)}>
			{inlineCode ? renderInlineCode(words) : words}
			{children}
		</span>
	);
	if (truncate && tooltip !== false) {
		// The wrapper is there whether or not the run is cut: one that appeared only once the run measured as cut changed the layout width,
		// so at the width where the bare run is cut and the wrapped one is not, the measure flipped on every render (React error 185).
		// The tooltip is the dsl-ui one, never the native title attribute; it has no content (and draws nothing) while the run is not cut.
		return (
			<Tooltip content={cut ? tooltipText : undefined} className={hasWidth ? 'min-w-0' : 'w-full min-w-0'}>
				{run}
			</Tooltip>
		);
	}
	return run;
}
