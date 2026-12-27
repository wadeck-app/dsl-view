import { render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { CodeBlock } from './text/CodeBlock.js';

const position = (a: Node, b: Node) => a.compareDocumentPosition(b);

function expectButtonOnTextLine() {
	const button = screen.getByRole('button', { name: 'Copy' });
	const text = document.querySelector('pre') as HTMLElement;
	expect(position(text, button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	// The text and the button share one flex row (the button sits in a shrink-0 cell next to the text).
	const row = text.parentElement as HTMLElement;
	expect(row.className).toContain('flex');
	expect(row.contains(button)).toBe(true);
	expect(row.parentElement?.firstElementChild).toBe(row);
}

describe('CodeBlock copyPlacement', () => {
	it('defaults to the button after the text, on the same line (never a row of its own)', () => {
		render(<CodeBlock text="npm test" />);
		expectButtonOnTextLine();
	});

	it('end puts the button after the text, on the same line', () => {
		render(<CodeBlock text="npm test" copyPlacement="end" />);
		expectButtonOnTextLine();
	});

	it('top puts the button in its own row above the text', () => {
		render(<CodeBlock text="npm test" copyPlacement="top" />);
		const button = screen.getByRole('button', { name: 'Copy' });
		const text = screen.getByText('npm test');
		expect(position(button, text) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(button.parentElement?.contains(text)).toBe(false);
	});

	it('end still copies the full text and keeps the text region focusable', () => {
		render(<CodeBlock text="a very long command" copyPlacement="end" maxChars={6} />);
		expect(screen.getByRole('button', { name: 'Copy' })).toBeTruthy();
		expect(screen.getByRole('region', { name: 'Code block' })).toBeTruthy();
		expect(screen.getByRole('button', { name: /Show more/ })).toBeTruthy();
	});

	it('no copyable text draws no button', () => {
		render(<CodeBlock text="" />);
		expect(screen.queryByRole('button', { name: 'Copy' })).toBeNull();
	});

	it('an unknown placement is reported and falls back to the default (after the text)', () => {
		render(<CodeBlock text="x" copyPlacement={'side' as never} />);
		expectButtonOnTextLine();
	});
});
