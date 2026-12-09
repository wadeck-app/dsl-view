import React from 'react';

import { CodeBlock } from './CodeBlock.js';

export interface JsonViewerProps {
	row?: Record<string, unknown>;
	field?: string;
	/** Caps the viewer's height with internal scroll (CSS value, e.g. "20rem", "400px"). Unset = unbounded, grows with content. */
	maxHeight?: string;
	/** Wraps long lines (line breaks kept). Off: lines stay whole and the viewer scrolls horizontally. @default true */
	wrap?: boolean;
	/** Shows a Copy button above the text that copies the whole displayed JSON, even when `maxChars` cuts the display. @default true */
	copyable?: boolean;
	/** Shows only the first N characters of a longer text, with a "Show more (N more characters)" control. A value that is not a positive whole number is reported and the whole text is shown. */
	maxChars?: number;
	/** Accessible name of the text region, read when it scrolls and takes focus. @default 'JSON' */
	ariaLabel?: string;
}

/**
 * A row field as pretty-printed JSON (raw text when it is not valid JSON), drawn by `CodeBlock`: Copy button, keyboard
 * scrollable region, `wrap`, `maxChars`.
 *
 * @registryCategory atomic
 * @registryTags json viewer code
 */
export function JsonViewer({ row, field, maxHeight, wrap = true, copyable = true, maxChars, ariaLabel = 'JSON' }: JsonViewerProps) {
	const value = field ? row?.[field] : undefined;
	// A field already parsed by the API (object/array) is printed as JSON; String() would give "[object Object]".
	const json = value !== null && typeof value === 'object' ? JSON.stringify(value) : String(value ?? '');
	let formatted = json;
	try {
		formatted = JSON.stringify(JSON.parse(json), null, 2);
	} catch {
		// not valid JSON, show raw
	}
	return <CodeBlock text={formatted} wrap={wrap} copyable={copyable} maxHeight={maxHeight} maxChars={maxChars} ariaLabel={ariaLabel} />;
}
