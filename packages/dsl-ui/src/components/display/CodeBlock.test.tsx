import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CodeBlock } from './CodeBlock.js';

const LOG = 'line one\n  indented two\n\nline four';

let errorSpy: ReturnType<typeof vi.spyOn>;
let warnSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
	errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
	warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
	cleanup();
});

function stubClipboard() {
	const writeText = vi.fn(async (_text: string) => undefined);
	vi.stubGlobal('navigator', { clipboard: { writeText } });
	return writeText;
}

async function clickAndFlush(element: HTMLElement) {
	await act(async () => {
		fireEvent.click(element);
		await Promise.resolve();
	});
}

describe('CodeBlock text', () => {
	it('renders the text verbatim, line breaks and indentation included', () => {
		const { container } = render(<CodeBlock text={LOG} />);
		const pre = container.querySelector('pre')!;
		expect(pre.textContent).toBe(LOG);
		expect(pre.className).toContain('font-mono');
	});

	it('renders an empty block without crashing, without a copy button and without a message', () => {
		const { container } = render(<CodeBlock text="" />);
		expect(container.querySelector('pre')!.textContent).toBe('');
		expect(screen.queryByRole('button')).toBeNull();
		expect(warnSpy).not.toHaveBeenCalled();
		expect(errorSpy).not.toHaveBeenCalled();
	});

	it('reports a text that is not a string once and renders an empty block', () => {
		const { container } = render(<CodeBlock text={{ a: 1 } as unknown as string} />);
		expect(container.querySelector('pre')!.textContent).toBe('');
		expect(errorSpy).toHaveBeenCalledTimes(1);
		expect(String(errorSpy.mock.calls[0][0])).toContain('[CodeBlock] `text` must be a string, got object');
	});

	it('uses the deeper surface and a border token', () => {
		const { container } = render(<CodeBlock text="x" />);
		const box = container.firstElementChild as HTMLElement;
		expect(box.className).toContain('bg-surface-deeper');
		expect(box.className).toContain('border-border');
	});
});

describe('CodeBlock wrap', () => {
	it('scrolls horizontally by default and keeps lines unwrapped', () => {
		const { container } = render(<CodeBlock text="x" />);
		const cls = container.querySelector('pre')!.className;
		expect(cls).toContain('whitespace-pre');
		expect(cls).not.toContain('whitespace-pre-wrap');
		expect(cls).toContain('overflow-x-auto');
	});

	it('wraps and preserves line breaks with wrap', () => {
		const { container } = render(<CodeBlock text="x" wrap />);
		const cls = container.querySelector('pre')!.className;
		expect(cls).toContain('whitespace-pre-wrap');
		expect(cls).toContain('break-words');
		expect(cls).not.toContain('overflow-x-auto');
	});
});

describe('CodeBlock scroll region and aria', () => {
	it('is a focusable labelled region when it scrolls horizontally', () => {
		render(<CodeBlock text="x" ariaLabel="Deploy command" />);
		const region = screen.getByRole('region', { name: 'Deploy command' });
		expect(region.tagName).toBe('PRE');
		expect(region.getAttribute('tabindex')).toBe('0');
	});

	it('has a default label', () => {
		render(<CodeBlock text="x" />);
		expect(screen.getByRole('region', { name: 'Code block' })).toBeInTheDocument();
	});

	it('wrapped without maxHeight does not scroll: no tab stop, no region', () => {
		const { container } = render(<CodeBlock text="x" wrap />);
		const pre = container.querySelector('pre')!;
		expect(pre.hasAttribute('tabindex')).toBe(false);
		expect(screen.queryByRole('region')).toBeNull();
	});

	it('wrapped with maxHeight scrolls vertically and is a focusable region', () => {
		render(<CodeBlock text="x" wrap maxHeight="10rem" ariaLabel="Build log" />);
		const region = screen.getByRole('region', { name: 'Build log' });
		expect(region.getAttribute('tabindex')).toBe('0');
		expect(region.className).toContain('overflow-y-auto');
	});
});

describe('CodeBlock maxHeight', () => {
	it('applies the CSS value as in JsonViewer', () => {
		const { container } = render(<CodeBlock text="x" maxHeight="20rem" />);
		const pre = container.querySelector('pre')!;
		expect(pre.style.maxHeight).toBe('20rem');
		expect(pre.className).toContain('overflow-auto');
	});

	it('is unbounded when unset', () => {
		const { container } = render(<CodeBlock text="x" />);
		expect(container.querySelector('pre')!.style.maxHeight).toBe('');
	});

	it('ignores an empty value and reports a value that is not a string', () => {
		const { container } = render(<CodeBlock text="x" maxHeight={300 as unknown as string} />);
		expect(container.querySelector('pre')!.style.maxHeight).toBe('');
		expect(errorSpy).toHaveBeenCalledTimes(1);
		expect(String(errorSpy.mock.calls[0][0])).toContain('[CodeBlock] `maxHeight` must be a CSS length string');
	});
});

describe('CodeBlock copy', () => {
	it('shows a copy button by default, before the text in DOM order (never over it)', () => {
		const { container } = render(<CodeBlock text="x" />);
		const button = screen.getByRole('button', { name: 'Copy' });
		const pre = container.querySelector('pre')!;
		expect(button.compareDocumentPosition(pre) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(pre.contains(button)).toBe(false);
	});

	it('has no copy button with copyable false', () => {
		render(<CodeBlock text="x" copyable={false} />);
		expect(screen.queryByRole('button')).toBeNull();
	});

	it('copies the text verbatim', async () => {
		const writeText = stubClipboard();
		render(<CodeBlock text={LOG} />);
		await clickAndFlush(screen.getByRole('button', { name: 'Copy' }));
		expect(writeText).toHaveBeenCalledExactlyOnceWith(LOG);
	});

	it('copies the FULL text even when maxChars cuts the display', async () => {
		const writeText = stubClipboard();
		const { container } = render(<CodeBlock text="0123456789" maxChars={4} />);
		expect(container.querySelector('pre')!.textContent).toBe('0123');
		await clickAndFlush(screen.getByRole('button', { name: 'Copy' }));
		expect(writeText).toHaveBeenCalledExactlyOnceWith('0123456789');
	});
});

describe('CodeBlock maxChars', () => {
	it('shows no control for a text that fits, at the exact limit too', () => {
		render(<CodeBlock text="abcd" maxChars={4} />);
		expect(screen.queryByRole('button', { name: /Show/ })).toBeNull();
	});

	it('cuts, then shows more and less', () => {
		const { container } = render(<CodeBlock text="0123456789" maxChars={4} />);
		const pre = container.querySelector('pre')!;
		expect(pre.textContent).toBe('0123');
		const more = screen.getByRole('button', { name: 'Show more (6 more characters)' });
		expect(more.getAttribute('aria-expanded')).toBe('false');
		expect(more.getAttribute('aria-controls')).toBe(pre.id);
		fireEvent.click(more);
		expect(pre.textContent).toBe('0123456789');
		const less = screen.getByRole('button', { name: 'Show less' });
		expect(less.getAttribute('aria-expanded')).toBe('true');
		fireEvent.click(less);
		expect(pre.textContent).toBe('0123');
	});

	it('reports an invalid maxChars once and shows the whole text', () => {
		const { container } = render(<CodeBlock text="0123456789" maxChars={-3} />);
		expect(container.querySelector('pre')!.textContent).toBe('0123456789');
		expect(screen.queryByRole('button', { name: /Show/ })).toBeNull();
		expect(String(errorSpy.mock.calls[0][0])).toContain('[CodeBlock] `maxChars` must be a positive whole number, got -3');
	});
});
