import { ChevronDown, ChevronRight } from 'lucide-react';
import React, { useId, useState } from 'react';

import { warnUnknownChoice } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';
import { CopyButton } from '@dsl-ui/components/controls/buttons/CopyButton.js';
import { reportOnce } from '@dsl-ui/components/dev/reportOnce.js';
import { maxCharsOf, truncateText } from './_truncateText.js';

export interface CodeBlockProps {
	/** The text shown verbatim (line breaks and indentation kept) and, with `copyable`, copied in full. */
	text: string;
	/** Wraps long lines (line breaks kept). Off: lines stay whole and the block scrolls horizontally. @default false */
	wrap?: boolean;
	/** Shows a Copy button above the text that copies the full `text`, even when `maxChars` cuts the display. No button for an empty text. @default true */
	copyable?: boolean;
	/** Caps the height with internal scroll (CSS value, e.g. "20rem", "400px"), as `JsonViewer.maxHeight`. Unset = grows with the content. */
	maxHeight?: string;
	/**
	 * Shows only the first N characters of a longer text, with a "Show more (N more characters)" control that reveals the
	 * rest (and "Show less" to cut again), as `Markdown.maxChars`. A value that is not a positive whole number is reported
	 * and the whole text is shown.
	 */
	maxChars?: number;
	/**
	 * Shows only the first N lines of a longer text, with a "Show more (N more lines)" control, for an output that is long in lines more than in
	 * characters. With `maxChars` the shorter cut applies. A value that is not a positive whole number is reported and the whole text is shown.
	 */
	maxLines?: number;
	/** Visible text and accessible name of the Copy button ("Copy stdout" when a page has several blocks). @default 'Copy' */
	copyLabel?: string;
	/** `danger` draws the block as an error output (danger border, tinted background and text). Unset: the neutral block. */
	tone?: 'danger';
	/**
	 * Where the Copy button sits. `end` (default): after the text on the same line, never on a row of its own (a one-line command reads as "text, then Copy"). `top`: its own row above the text (takes a whole line; only for a block where that is wanted).
	 */
	copyPlacement?: 'top' | 'end';
	/** Accessible name of the text region, read when it scrolls and takes focus. @default 'Code block' */
	ariaLabel?: string;
}

const BOX_CLASS = 'rounded border border-border bg-surface-deeper text-content';
const DANGER_BOX_CLASS = 'rounded border border-danger bg-danger-bg text-hue-red';
const TONE_CHOICES = { danger: true } as const;
const PLACEMENT_CHOICES = { top: true, end: true } as const;
const TOGGLE_CLASS =
	'm-1 inline-flex items-center gap-1 text-xs text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-solid)]';

// Full class strings: Tailwind reads source text, a class built at runtime generates no rule.
function preClassOf(wrap: boolean, maxHeight: string | undefined): string {
	if (wrap) {
		return maxHeight
			? 'm-0 whitespace-pre-wrap break-words p-3 font-mono text-xs overflow-y-auto'
			: 'm-0 whitespace-pre-wrap break-words p-3 font-mono text-xs';
	}
	return maxHeight ? 'm-0 whitespace-pre p-3 font-mono text-xs overflow-auto' : 'm-0 whitespace-pre p-3 font-mono text-xs overflow-x-auto';
}

function textOf(text: unknown): string {
	if (text === undefined || text === null) {
		return '';
	}
	if (typeof text === 'string') {
		return text;
	}
	if (typeof text === 'number' || typeof text === 'boolean') {
		return String(text);
	}
	reportOnce(`[CodeBlock] \`text\` must be a string, got ${Array.isArray(text) ? 'an array' : typeof text}: nothing is rendered.`, console.error);
	return '';
}

function heightOf(maxHeight: unknown): string | undefined {
	if (maxHeight === undefined || maxHeight === null || maxHeight === '') {
		return undefined;
	}
	if (typeof maxHeight === 'string') {
		return maxHeight;
	}
	reportOnce(
		`[CodeBlock] \`maxHeight\` must be a CSS length string such as "20rem", got ${Array.isArray(maxHeight) ? 'an array' : typeof maxHeight}: the height is not capped.`,
		console.error
	);
	return undefined;
}

// A line cap that is a positive whole number; anything else is reported and means no cap.
function maxLinesOf(maxLines: unknown): number | undefined {
	if (maxLines === undefined) {
		return undefined;
	}
	if (typeof maxLines === 'number' && Number.isInteger(maxLines) && maxLines > 0) {
		return maxLines;
	}
	reportOnce(`[CodeBlock] \`maxLines\` must be a positive whole number, got ${JSON.stringify(maxLines)}: the whole text is shown.`, console.error);
	return undefined;
}

// The index where the line after the first `lines` begins (the line break that ends them is not part of what is shown); undefined when the text has no more.
function offsetAfterLines(full: string, lines: number): number | undefined {
	let index = -1;
	for (let seen = 0; seen < lines; seen += 1) {
		index = full.indexOf('\n', index + 1);
		if (index === -1) {
			return undefined;
		}
	}
	return index;
}

/**
 * Monospace preformatted text for logs, commands and payloads: verbatim, optional wrapping, a Copy button, a height cap
 * with scroll and a "Show more" cut for very long text. The scrolling region is focusable so the keyboard can scroll it.
 *
 * @registryCategory atomic
 * @registryTags code block text
 */
export function CodeBlock({ text, wrap = false, copyable = true, maxHeight, maxChars, maxLines, copyLabel, tone, copyPlacement = 'end', ariaLabel }: CodeBlockProps) {
	warnUnknownChoice('CodeBlock', 'tone', tone, TONE_CHOICES);
	warnUnknownChoice('CodeBlock', 'copyPlacement', copyPlacement, PLACEMENT_CHOICES);
	// An unknown value (reported above) takes the default: after the text.
	const copyAtEnd = copyPlacement !== 'top';
	const danger = tone === 'danger';
	const [expanded, setExpanded] = useState(false);
	const preId = useId();
	const full = textOf(text);
	const height = heightOf(maxHeight);
	const lineLimit = maxLinesOf(maxLines);
	const lineOffset = lineLimit === undefined ? undefined : offsetAfterLines(full, lineLimit);
	const charLimit = maxCharsOf(maxChars, 'CodeBlock');
	const limit = lineOffset === undefined ? charLimit : charLimit === undefined ? lineOffset : Math.min(charLimit, lineOffset);
	const { shown, hidden, overflows } = truncateText(full, limit, expanded);
	// The words of the control: lines when the line cap is what cut the text, characters otherwise.
	const cutByLines = lineOffset !== undefined && (charLimit === undefined || lineOffset <= charLimit);
	const hiddenText = cutByLines ? `${full.slice(shown.length).split('\n').length - (full[shown.length] === '\n' ? 1 : 0)} more lines` : `${hidden} more characters`;
	// Only a block that can scroll is a tab stop and a named region.
	const scrolls = !wrap || height !== undefined;
	const showCopy = copyable !== false && full !== '';
	const label = typeof ariaLabel === 'string' && ariaLabel !== '' ? ariaLabel : 'Code block';

	const preElement = (
		<pre
			id={preId}
			className={copyAtEnd ? `${preClassOf(wrap === true, height)} min-w-0 flex-1` : preClassOf(wrap === true, height)}
			style={height ? { maxHeight: height } : undefined}
			tabIndex={scrolls ? 0 : undefined}
			role={scrolls ? 'region' : undefined}
			aria-label={scrolls ? label : undefined}
		>
			{shown}
		</pre>
	);

	return (
		<div className={danger ? DANGER_BOX_CLASS : BOX_CLASS} data-tone={danger ? 'danger' : undefined}>
			{/* Own row above the text, never an overlay: it cannot cover the first line on a narrow width. */}
			{showCopy && !copyAtEnd && (
				<div className="flex justify-end px-2 pt-2">
					<CopyButton text={full} label={copyLabel} />
				</div>
			)}
			{copyAtEnd ? (
				<div className="flex items-start gap-1 pr-2">
					{preElement}
					{showCopy && (
						<div className="shrink-0 pt-2">
							<CopyButton text={full} label={copyLabel} />
						</div>
					)}
				</div>
			) : (
				preElement
			)}
			{overflows && (
				<button type="button" onClick={() => setExpanded(value => !value)} aria-expanded={expanded} aria-controls={preId} className={TOGGLE_CLASS}>
					{expanded ? <ChevronDown className="h-3 w-3" aria-hidden /> : <ChevronRight className="h-3 w-3" aria-hidden />}
					{expanded ? 'Show less' : `Show more (${hiddenText})`}
				</button>
			)}
		</div>
	);
}
