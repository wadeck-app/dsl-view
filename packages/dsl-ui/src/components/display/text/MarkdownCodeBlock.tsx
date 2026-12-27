import React from 'react';
import type { ExtraProps } from 'react-markdown';

import { CodeBlock } from './CodeBlock.js';

/**
 * The text of a fenced block's `<code>`: hast adds a trailing newline to the code node's value, which is not part of
 * the code the author wrote and must not end up in the clipboard.
 */
export function codeTextOf(node: ExtraProps['node']): string {
	const code = node?.children.find(child => child.type === 'element' && child.tagName === 'code');
	if (!code || code.type !== 'element') {
		return '';
	}
	const text = code.children.map(child => (child.type === 'text' ? child.value : '')).join('');
	return text.endsWith('\n') ? text.slice(0, -1) : text;
}

/** A fenced code block of a markdown text: the shared `CodeBlock` (Copy button, failure reason, scroll region) with a vertical margin. */
export function MarkdownCodeBlock({ code }: { code: string }) {
	return (
		<div className="my-2">
			<CodeBlock text={code} />
		</div>
	);
}
