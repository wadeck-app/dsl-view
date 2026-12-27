import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { codeTextOf, MarkdownCodeBlock } from './MarkdownCodeBlock.js';

// Minimal hast shapes: only the fields codeTextOf reads.
type HastNode = Parameters<typeof codeTextOf>[0];
const el = (tagName: string, children: unknown[]) => ({ type: 'element', tagName, properties: {}, children });
const text = (value: string) => ({ type: 'text', value });
const pre = (children: unknown[]) => el('pre', children) as unknown as HastNode;

describe('codeTextOf', () => {
	it('returns the text of the <code> child, without the newline hast appends to a fenced block', () => {
		expect(codeTextOf(pre([el('code', [text('const a = 1;\nconst b = 2;\n')])]))).toBe('const a = 1;\nconst b = 2;');
	});

	it('keeps a text that has no trailing newline, and only drops ONE trailing newline', () => {
		expect(codeTextOf(pre([el('code', [text('x')])]))).toBe('x');
		expect(codeTextOf(pre([el('code', [text('x\n\n')])]))).toBe('x\n');
	});

	it('joins the text pieces of a highlighted block and skips nested elements', () => {
		expect(codeTextOf(pre([el('code', [text('a'), el('span', [text('IGNORED')]), text('b\n')])]))).toBe('ab');
	});

	it('is empty when there is no node, no <code> child, or the <code> is not an element', () => {
		expect(codeTextOf(undefined)).toBe('');
		expect(codeTextOf(pre([el('span', [text('not code')])]))).toBe('');
		expect(codeTextOf(pre([]))).toBe('');
		expect(codeTextOf(pre([text('bare text')]))).toBe('');
	});
});

describe('MarkdownCodeBlock', () => {
	function stubClipboard(writeText: ((value: string) => Promise<void>) | undefined) {
		vi.stubGlobal('navigator', { ...navigator, clipboard: writeText ? { writeText } : undefined });
	}

	it('draws the shared CodeBlock: the code in a <pre>, verbatim, in a keyboard scrollable region', () => {
		render(<MarkdownCodeBlock code={'a\n  b'} />);
		const pre = screen.getByText(/a/).closest('pre')!;
		expect(pre.textContent).toBe('a\n  b');
		expect(screen.getByRole('region', { name: 'Code block' })).toBe(pre);
	});

	it('copies exactly the code it was given, through the shared CopyButton', async () => {
		const writeText = vi.fn().mockResolvedValue(undefined);
		stubClipboard(writeText);
		render(<MarkdownCodeBlock code={'line 1\nline 2'} />);

		await act(async () => {
			fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
		});

		expect(writeText).toHaveBeenCalledTimes(1);
		expect(writeText).toHaveBeenCalledWith('line 1\nline 2');
		expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument();
	});

	it('shows the reason of a failed copy in an alert and logs it', async () => {
		const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		stubClipboard(undefined);
		render(<MarkdownCodeBlock code="x" />);

		await act(async () => {
			fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
		});

		expect(screen.getByRole('alert')).toHaveTextContent('Copy failed: the clipboard is only available on https or localhost');
		expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('could not copy'));
	});

	it('has no copy button for an empty fence', () => {
		render(<MarkdownCodeBlock code="" />);
		expect(screen.queryByRole('button')).toBeNull();
	});
});
