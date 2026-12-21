import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Text } from './Text.js';

let scrollWidth = 50;

// jsdom has no layout: the tests set the measured widths themselves.
beforeEach(() => {
	scrollWidth = 50;
	vi.stubGlobal('ResizeObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} });
	Object.defineProperty(HTMLElement.prototype, 'scrollWidth', { configurable: true, get: () => scrollWidth });
	Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 100 });
});

afterEach(() => {
	vi.unstubAllGlobals();
	delete (HTMLElement.prototype as unknown as Record<string, unknown>).scrollWidth;
	delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth;
});

describe('Text truncate keeps one tree', () => {
	// A wrapper that appears only once the run measures as cut changes the layout width, so the run can measure as cut and uncut in turn
	// (React error 185 at the width where the bare run is cut and the wrapped one is not). The run must be the same element before and after.
	it('the run element is not replaced when it starts to measure as cut', () => {
		const { rerender, container } = render(<Text text="short" truncate />);
		const before = container.querySelector('.truncate');
		scrollWidth = 400;
		rerender(<Text text="short!" truncate />);
		expect(before).not.toBeNull();
		expect(container.querySelector('.truncate')).toBe(before);
		expect(before?.textContent).toBe('short!');
	});

	it('an uncut run draws no tooltip card, a cut one does', () => {
		const { rerender } = render(<Text text="short" truncate />);
		expect(screen.queryByRole('tooltip')).toBeNull();
		scrollWidth = 400;
		rerender(<Text text="short!" truncate />);
		expect(screen.getByRole('tooltip').textContent).toBe('short!');
	});

	it('tooltip false keeps the bare run, without a wrapper', () => {
		const { container } = render(<Text text="short" truncate tooltip={false} />);
		expect(container.firstElementChild).toBe(screen.getByText('short'));
	});
});
