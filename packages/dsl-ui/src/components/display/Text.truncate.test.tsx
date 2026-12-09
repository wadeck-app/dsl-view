import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Text } from './Text.js';

const LONG = 'a-very-long-identifier-that-does-not-fit-in-its-cell';

// jsdom has no layout: scrollWidth and clientWidth are 0. The tests set them.
let scrollWidth = 0;
let clientWidth = 0;

let resizeCallbacks: Array<() => void> = [];
let disconnected = 0;

function stubResizeObserver(): void {
	vi.stubGlobal(
		'ResizeObserver',
		class {
			constructor(callback: () => void) {
				resizeCallbacks.push(callback);
			}
			observe(): void {}
			unobserve(): void {}
			disconnect(): void {
				disconnected += 1;
			}
		},
	);
}

beforeEach(() => {
	scrollWidth = 0;
	clientWidth = 0;
	resizeCallbacks = [];
	disconnected = 0;
	Object.defineProperty(HTMLElement.prototype, 'scrollWidth', { configurable: true, get: () => scrollWidth });
	Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => clientWidth });
});

afterEach(() => {
	// Direct assignments on the prototype are not undone by vitest: remove them.
	delete (HTMLElement.prototype as unknown as Record<string, unknown>).scrollWidth;
	delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth;
});

describe('Text without truncate', () => {
	it('stays a single inline span, no wrapper, no tooltip', () => {
		const { container } = render(<Text text="hello" />);
		expect(container.children).toHaveLength(1);
		expect(container.firstElementChild?.tagName).toBe('SPAN');
		expect(container.firstElementChild?.children).toHaveLength(0);
		expect(screen.queryByRole('tooltip')).toBeNull();
	});

	it('does not measure and does not observe, even when the text is wider than its box', () => {
		stubResizeObserver();
		scrollWidth = 500;
		clientWidth = 100;
		render(<Text text={LONG} />);
		expect(resizeCallbacks).toHaveLength(0);
		expect(screen.queryByRole('tooltip')).toBeNull();
	});

	it('ignores maxWidth and reports it as an authoring error', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { container } = render(<Text text="hello" maxWidth="sm" />);
		expect(error).toHaveBeenCalledTimes(1);
		expect(String(error.mock.calls[0][0])).toContain('[Text]');
		expect(String(error.mock.calls[0][0])).toContain('maxWidth');
		expect(String(error.mock.calls[0][0])).toContain('truncate');
		const span = container.firstElementChild as HTMLElement;
		expect(span.className).not.toContain('max-w');
		expect(span.className).not.toContain('truncate');
	});

	it('does not report anything when maxWidth is absent', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		render(<Text text="hello" />);
		expect(error).not.toHaveBeenCalled();
	});

	it('does not report maxWidth when truncate is on', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		render(<Text text="hello" truncate maxWidth="sm" />);
		expect(error).not.toHaveBeenCalled();
	});
});

describe('Text truncate', () => {
	it('cuts to one line with an ellipsis and may shrink in its container', () => {
		const { container } = render(<Text text={LONG} truncate />);
		const span = container.querySelector('span') as HTMLElement;
		expect(span.classList.contains('truncate')).toBe(true);
		expect(span.classList.contains('min-w-0')).toBe(true);
		expect(span.className).not.toMatch(/max-w-(xs|sm|md|lg|xl)/);
	});

	it.each(['xs', 'sm', 'md', 'lg', 'xl'] as const)('maxWidth %s uses the matching Tailwind class', size => {
		const { container } = render(<Text text={LONG} truncate maxWidth={size} />);
		const span = container.querySelector('span') as HTMLElement;
		expect(span.classList.contains(`max-w-${size}`)).toBe(true);
	});

	// Tailwind has its own max-w-3xs / max-w-2xs (256px, 288px): the three small steps are arbitrary pixel values, written out in full.
	it.each([
		['4xs', 'max-w-[96px]'],
		['3xs', 'max-w-[128px]'],
		['2xs', 'max-w-[160px]'],
	] as const)('maxWidth %s is %s', (size, expected) => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { container } = render(<Text text={LONG} truncate maxWidth={size} />);
		const span = container.querySelector('span') as HTMLElement;
		expect(span.classList.contains(expected)).toBe(true);
		expect(span.classList.contains('truncate')).toBe(true);
		expect(error).not.toHaveBeenCalled();
		expect(warn).not.toHaveBeenCalled();
	});

	it('an unknown maxWidth lists every allowed name, the new small steps included, in the report', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Text text={LONG} truncate maxWidth={'huge' as never} />);
		const message = String(warn.mock.calls[0][0]);
		for (const name of ['4xs', '3xs', '2xs', 'xs', 'sm', 'md', 'lg', 'xl']) {
			expect(message).toContain(name);
		}
	});

	it('keeps tone, size and mono', () => {
		const { container } = render(<Text text={LONG} truncate tone="muted" size="xs" mono />);
		const span = container.querySelector('span') as HTMLElement;
		expect(span.classList.contains('text-muted')).toBe(true);
		expect(span.classList.contains('text-xs')).toBe(true);
		expect(span.classList.contains('font-mono')).toBe(true);
	});

	it('adds no tooltip and no wrapper when the text fits', () => {
		stubResizeObserver();
		scrollWidth = 100;
		clientWidth = 100;
		const { container } = render(<Text text="short" truncate />);
		expect(screen.queryByRole('tooltip')).toBeNull();
		expect(container.children).toHaveLength(1);
		expect(container.firstElementChild?.textContent).toBe('short');
		expect(container.firstElementChild?.children).toHaveLength(0);
	});

	it('shows the whole text in the tooltip when the text is cut', () => {
		stubResizeObserver();
		scrollWidth = 400;
		clientWidth = 100;
		render(<Text text={LONG} truncate />);
		expect(screen.getByRole('tooltip').textContent).toBe(LONG);
	});

	it('does not use the native title attribute', () => {
		stubResizeObserver();
		scrollWidth = 400;
		clientWidth = 100;
		const { container } = render(<Text text={LONG} truncate />);
		expect(container.querySelector('[title]')).toBeNull();
	});

	it('tooltips the plain text when inlineCode is on and the text is cut', () => {
		stubResizeObserver();
		scrollWidth = 400;
		clientWidth = 100;
		render(<Text text="Run `ls` in the folder" truncate inlineCode />);
		expect(screen.getByRole('tooltip').textContent).toBe('Run `ls` in the folder');
	});

	it('follows a resize: the tooltip appears when the box shrinks and goes away when it grows', () => {
		stubResizeObserver();
		scrollWidth = 100;
		clientWidth = 100;
		render(<Text text={LONG} truncate />);
		expect(screen.queryByRole('tooltip')).toBeNull();

		clientWidth = 40;
		act(() => resizeCallbacks.forEach(callback => callback()));
		expect(screen.getByRole('tooltip').textContent).toBe(LONG);

		clientWidth = 100;
		act(() => resizeCallbacks.forEach(callback => callback()));
		expect(screen.queryByRole('tooltip')).toBeNull();
	});

	it('measures again when the text changes', () => {
		stubResizeObserver();
		scrollWidth = 100;
		clientWidth = 100;
		const { rerender } = render(<Text text="short" truncate />);
		expect(screen.queryByRole('tooltip')).toBeNull();
		scrollWidth = 300;
		rerender(<Text text={LONG} truncate />);
		expect(screen.getByRole('tooltip').textContent).toBe(LONG);
	});

	it('stops observing on unmount', () => {
		stubResizeObserver();
		const { unmount } = render(<Text text={LONG} truncate />);
		expect(resizeCallbacks.length).toBeGreaterThan(0);
		const before = disconnected;
		unmount();
		expect(disconnected).toBeGreaterThan(before);
	});

	it('works without ResizeObserver (measured once, no error)', () => {
		vi.stubGlobal('ResizeObserver', undefined);
		scrollWidth = 400;
		clientWidth = 100;
		render(<Text text={LONG} truncate />);
		expect(screen.getByRole('tooltip').textContent).toBe(LONG);
	});

	it('works in jsdom without layout (both widths 0): no tooltip, no error', () => {
		render(<Text text={LONG} truncate />);
		expect(screen.queryByRole('tooltip')).toBeNull();
		expect(screen.getByText(LONG)).toBeTruthy();
	});
});
