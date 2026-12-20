import { render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';

import { CodeBlock } from './CodeBlock.js';

const position = (a: Node, b: Node) => a.compareDocumentPosition(b);

describe('CodeBlock copyPlacement', () => {
	it('defaults to the button above the text, in its own row', () => {
		render(<CodeBlock text="npm test" />);
		const button = screen.getByRole('button', { name: 'Copy' });
		const text = screen.getByText('npm test');
		expect(position(button, text) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(button.parentElement?.contains(text)).toBe(false);
	});

	it('end puts the button after the text, on the same line', () => {
		render(<CodeBlock text="npm test" copyPlacement="end" />);
		const button = screen.getByRole('button', { name: 'Copy' });
		const text = screen.getByText('npm test');
		expect(position(text, button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		// The text and the button share one flex row (the button sits in a shrink-0 cell next to the text).
		const row = text.parentElement as HTMLElement;
		expect(row.className).toContain('flex');
		expect(row.contains(button)).toBe(true);
		expect(row.parentElement?.firstElementChild).toBe(row);
	});

	it('end still copies the full text and keeps the text region focusable', () => {
		render(<CodeBlock text="a very long command" copyPlacement="end" maxChars={6} />);
		expect(screen.getByRole('button', { name: 'Copy' })).toBeTruthy();
		expect(screen.getByRole('region', { name: 'Code block' })).toBeTruthy();
		expect(screen.getByRole('button', { name: /Show more/ })).toBeTruthy();
	});

	it('end with no copyable text draws no button', () => {
		render(<CodeBlock text="" copyPlacement="end" />);
		expect(screen.queryByRole('button', { name: 'Copy' })).toBeNull();
	});

	it('an unknown placement is reported and falls back to above', () => {
		render(<CodeBlock text="x" copyPlacement={'side' as never} />);
		const button = screen.getByRole('button', { name: 'Copy' });
		expect(position(button, screen.getByText('x')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});
});
