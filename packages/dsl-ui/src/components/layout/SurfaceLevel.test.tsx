import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '../dev/reportOnce.js';
import { SurfaceLevel } from './SurfaceLevel.js';

beforeEach(() => resetReportedMessages());

describe('SurfaceLevel', () => {
	it('sets data-surface-level on a plain div around its children', () => {
		render(
			<SurfaceLevel level={2}>
				<p>inside</p>
			</SurfaceLevel>
		);
		const box = screen.getByText('inside').parentElement!;
		expect(box.tagName).toBe('DIV');
		expect(box).toHaveAttribute('data-surface-level', '2');
	});

	it('is level 1 by default', () => {
		render(
			<SurfaceLevel>
				<p>inside</p>
			</SurfaceLevel>
		);
		expect(screen.getByText('inside').parentElement).toHaveAttribute('data-surface-level', '1');
	});

	it.each([0, 1, 2, 3, 4] as const)('accepts level %i', level => {
		render(
			<SurfaceLevel level={level}>
				<p>x</p>
			</SurfaceLevel>
		);
		expect(screen.getByText('x').parentElement).toHaveAttribute('data-surface-level', String(level));
	});

	it('reports a level it does not know and uses level 1', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(
			<SurfaceLevel level={7 as never}>
				<p>x</p>
			</SurfaceLevel>
		);
		expect(screen.getByText('x').parentElement).toHaveAttribute('data-surface-level', '1');
		expect([...error.mock.calls, ...warn.mock.calls].some(call => String(call[0]).includes('SurfaceLevel'))).toBe(true);
		error.mockRestore();
		warn.mockRestore();
	});

	it('nests: each container keeps its own absolute level', () => {
		render(
			<SurfaceLevel level={1}>
				<SurfaceLevel level={3}>
					<p>deep</p>
				</SurfaceLevel>
			</SurfaceLevel>
		);
		expect(screen.getByText('deep').parentElement).toHaveAttribute('data-surface-level', '3');
		expect(screen.getByText('deep').parentElement!.parentElement).toHaveAttribute('data-surface-level', '1');
	});

	it('passes a layout class through and sets no background class of its own', () => {
		render(
			<SurfaceLevel className="p-4 rounded">
				<p>x</p>
			</SurfaceLevel>
		);
		const box = screen.getByText('x').parentElement!;
		expect(box).toHaveClass('p-4', 'rounded');
		expect(box.className).not.toMatch(/\bbg-/);
	});
});
