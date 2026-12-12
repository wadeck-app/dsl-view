import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Text } from './Text.js';

const LONG = 'a-very-long-identifier-that-does-not-fit-in-its-cell';

// jsdom has no layout: scrollWidth and clientWidth are 0. The tests set them so the run is cut.
beforeEach(() => {
	vi.stubGlobal('ResizeObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} });
	Object.defineProperty(HTMLElement.prototype, 'scrollWidth', { configurable: true, get: () => 400 });
	Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 100 });
});

afterEach(() => {
	vi.unstubAllGlobals();
	delete (HTMLElement.prototype as unknown as Record<string, unknown>).scrollWidth;
	delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth;
});

describe('Text truncate tooltip', () => {
	it('a string replaces the text of the tooltip of a cut run (the full line, not the cut part)', () => {
		render(<Text text={LONG} truncate tooltip="Key abc, added 3 days ago" />);
		expect(screen.getByRole('tooltip').textContent).toBe('Key abc, added 3 days ago');
	});

	it('false draws no tooltip even when the run is cut (an outer Tooltip owns it)', () => {
		render(<Text text={LONG} truncate tooltip={false} />);
		expect(screen.queryByRole('tooltip')).toBeNull();
	});

	it('unset keeps the full text as the tooltip', () => {
		render(<Text text={LONG} truncate />);
		expect(screen.getByRole('tooltip').textContent).toBe(LONG);
	});

	it('without truncate the prop is reported and ignored', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		render(<Text text="short" tooltip="x" />);
		expect(screen.queryByRole('tooltip')).toBeNull();
		expect(error).toHaveBeenCalledWith(expect.stringContaining('[Text] tooltip is ignored'));
		error.mockRestore();
	});

	it('a value that is not a string or false is reported and the full text stays', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		render(<Text text={LONG} truncate tooltip={3 as never} />);
		expect(screen.getByRole('tooltip').textContent).toBe(LONG);
		expect(error).toHaveBeenCalledWith(expect.stringContaining('[Text] tooltip must be a string or false'));
		error.mockRestore();
	});
});
