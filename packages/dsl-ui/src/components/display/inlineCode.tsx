import React from 'react';

const CODE_CLASS = 'font-mono';
// A piece is a backtick, at least one character that is not a backtick or a line break, a backtick.
const PIECE = /`([^`\n]+)`/g;

/**
 * Turns the `backtick` pieces of a text into monospace `<code>` elements and leaves the rest as text. The piece is text, never HTML.
 * An unmatched backtick or an empty pair (two backticks in a row) stays as written. For a title or a description you give a component:
 * it is not markdown (no emphasis, no link, no block), only this one inline form.
 */
export function renderInlineCode(text: string): React.ReactNode {
	if (typeof text !== 'string' || !text.includes('`')) {
		return text;
	}
	const parts: React.ReactNode[] = [];
	let last = 0;
	for (const match of text.matchAll(PIECE)) {
		const start = match.index ?? 0;
		if (start > last) {
			parts.push(text.slice(last, start));
		}
		parts.push(
			<code key={start} className={CODE_CLASS}>
				{match[1]}
			</code>
		);
		last = start + match[0].length;
	}
	if (parts.length === 0) {
		return text;
	}
	if (last < text.length) {
		parts.push(text.slice(last));
	}
	return parts;
}
