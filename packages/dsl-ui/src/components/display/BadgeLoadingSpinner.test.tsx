import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Badge } from './Badge.js';

const root = (container: HTMLElement) => container.firstChild as HTMLElement;
const ring = (el: HTMLElement) => el.querySelector('[data-loading-ring]');
const spinner = (el: HTMLElement) => el.querySelector('[data-loading-icon]');

afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe('Badge loadingStyle spinner', () => {
	it('turns a loader icon and draws no ring, and says it is busy', () => {
		const badge = root(render(<Badge label="host-1" loading loadingStyle="spinner" />).container);
		expect(spinner(badge)).not.toBeNull();
		expect(spinner(badge)).toHaveClass('animate-spin');
		expect(ring(badge)).toBeNull();
		expect(badge).toHaveAttribute('aria-busy', 'true');
		expect(badge).toHaveAttribute('data-loading', 'spinner');
		expect(badge.textContent).toBe('host-1');
	});

	it('replaces the icon of the badge while it waits and gives it back afterwards', () => {
		vi.useFakeTimers();
		const { container, rerender } = render(<Badge label="host-1" icon="clock" loading loadingStyle="spinner" />);
		const badge = root(container);
		expect(badge.querySelectorAll('svg')).toHaveLength(1);
		expect(spinner(badge)).not.toBeNull();
		rerender(<Badge label="host-1" icon="clock" loadingStyle="spinner" />);
		act(() => {
			vi.advanceTimersByTime(600);
		});
		expect(spinner(root(container))).toBeNull();
		expect(root(container).querySelectorAll('svg')).toHaveLength(1);
	});

	it('keeps the size of the other states: a spinner takes the room of the 12px icon, with the same gap', () => {
		const withIcon = root(render(<Badge label="host-1" icon="clock" loading loadingStyle="spinner" />).container);
		const without = root(render(<Badge label="host-1" loading loadingStyle="spinner" />).container);
		expect(withIcon.className).toContain('gap-1');
		expect(without.className).toContain('gap-1');
		expect(spinner(withIcon)).toHaveClass('h-3', 'w-3', 'shrink-0');
		expect(withIcon.className).not.toContain('relative');
	});

	it('is calm for reduced motion: the icon stays, it does not turn', () => {
		const badge = root(render(<Badge label="host-1" loading loadingStyle="spinner" />).container);
		expect(spinner(badge)).toHaveClass('motion-reduce:animate-none');
	});

	it('keeps the orbit ring by default and for an explicit orbit', () => {
		const byDefault = root(render(<Badge label="host-1" loading />).container);
		const explicit = root(render(<Badge label="host-1" loading loadingStyle="orbit" />).container);
		for (const badge of [byDefault, explicit]) {
			expect(ring(badge)).not.toBeNull();
			expect(spinner(badge)).toBeNull();
			expect(badge).toHaveAttribute('data-loading', 'orbit');
		}
	});

	it('draws nothing of the wait when not loading, whatever the style', () => {
		const badge = root(render(<Badge label="host-1" loadingStyle="spinner" />).container);
		expect(spinner(badge)).toBeNull();
		expect(ring(badge)).toBeNull();
		expect(badge).not.toHaveAttribute('aria-busy');
		expect(badge).not.toHaveAttribute('data-loading');
	});

	it('reports an unknown style and draws the orbit', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const badge = root(render(<Badge label="host-1" loading loadingStyle={'dots' as unknown as 'orbit'} />).container);
		expect(ring(badge)).not.toBeNull();
		expect(warn.mock.calls.flat().join(' ')).toContain('unknown loadingStyle "dots"');
	});
});
