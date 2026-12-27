import { act, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Badge } from './labels/Badge.js';

const root = (container: HTMLElement) => container.firstChild as HTMLElement;
const ring = (el: HTMLElement) => el.querySelector('[data-loading-ring]');

afterEach(() => {
	vi.useRealTimers();
});

describe('Badge loading', () => {
	it('draws the orbit ring and says it is busy, without touching the label', () => {
		const { container } = render(<Badge label="host-1" loading />);
		const badge = root(container);
		expect(ring(badge)).not.toBeNull();
		expect(badge).toHaveAttribute('aria-busy', 'true');
		expect(badge).toHaveAttribute('data-loading', 'orbit');
		expect(badge.textContent).toBe('host-1');
	});

	it('keeps its size: the ring takes no room and only adds `relative` to the classes', () => {
		const idle = root(render(<Badge label="host-1" />).container);
		const busy = root(render(<Badge label="host-1" loading />).container);
		const idleClasses = idle.className.split(/\s+/).filter(Boolean);
		const busyClasses = busy.className.split(/\s+/).filter(Boolean);
		expect(busyClasses.filter((c) => !idleClasses.includes(c))).toStrictEqual(['relative']);
		expect(idleClasses.filter((c) => !busyClasses.includes(c))).toStrictEqual([]);
		expect(ring(busy)).toHaveClass('absolute', 'pointer-events-none');
	});

	it('has no ring, no aria-busy and no data-loading when not loading', () => {
		const badge = root(render(<Badge label="host-1" />).container);
		expect(ring(badge)).toBeNull();
		expect(badge).not.toHaveAttribute('aria-busy');
		expect(badge).not.toHaveAttribute('data-loading');
	});

	it('keeps the ring at least 500 ms so an instant answer does not flash it, then removes it', () => {
		vi.useFakeTimers();
		const { container, rerender } = render(<Badge label="host-1" loading />);
		rerender(<Badge label="host-1" loading={false} />);
		const badge = root(container);
		// aria-busy follows the real state at once, the ring only lingers.
		expect(badge).not.toHaveAttribute('aria-busy');
		expect(ring(badge)).not.toBeNull();
		act(() => {
			vi.advanceTimersByTime(499);
		});
		expect(ring(badge)).not.toBeNull();
		act(() => {
			vi.advanceTimersByTime(2);
		});
		expect(ring(badge)).toBeNull();
	});

	it('works on a link badge and on a removable badge', () => {
		const link = render(
			<MemoryRouter>
				<Badge label="host-1" href="/machines/1" loading />
			</MemoryRouter>,
		);
		const anchor = link.container.querySelector('a') as HTMLElement;
		expect(ring(anchor)).not.toBeNull();
		expect(anchor).toHaveAttribute('aria-busy', 'true');
		const removable = render(<Badge label="host-2" onRemove={() => undefined} loading />);
		expect(ring(removable.container.firstChild as HTMLElement)).not.toBeNull();
	});

	it('is kept with a numeric hue, a variant and a data attribute of the same name losing to the host', () => {
		const { container } = render(<Badge label="x" hue={140} loading data={{ loading: 'host' }} />);
		const badge = root(container);
		expect(badge).toHaveClass('bg-[var(--hue-tint)]', 'relative');
		expect(badge).toHaveAttribute('data-loading', 'host');
	});
});
