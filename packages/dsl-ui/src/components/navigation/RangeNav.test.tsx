import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '../dev/reportOnce.js';
import { RangeNav } from './RangeNav.js';

const mid = { label: 'Mar 3 - Mar 9', atStart: false, atEnd: false };

beforeEach(() => resetReportedMessages());

describe('RangeNav', () => {
	it('shows the range and the three buttons in order, in a group named after the noun', () => {
		render(<RangeNav {...mid} onShift={vi.fn()} onLatest={vi.fn()} noun="week" />);
		expect(screen.getByRole('group', { name: 'Move by week' })).toBeInTheDocument();
		expect(screen.getAllByRole('button').map(b => b.textContent)).toStrictEqual(['Previous', 'Next', 'Latest']);
		expect(screen.getByText('Mar 3 - Mar 9')).toHaveAttribute('aria-live', 'polite');
	});

	it('names every button with the noun, so two navigators on a page can be told apart', () => {
		render(<RangeNav {...mid} onShift={vi.fn()} onLatest={vi.fn()} noun="week" />);
		for (const name of ['Previous week', 'Next week', 'Latest week']) {
			expect(screen.getByRole('button', { name })).toBeInTheDocument();
		}
	});

	it('takes an accessible name for the group, and defaults the noun to "range"', () => {
		const { rerender } = render(<RangeNav {...mid} onShift={vi.fn()} />);
		expect(screen.getByRole('group', { name: 'Move by range' })).toBeInTheDocument();
		rerender(<RangeNav {...mid} onShift={vi.fn()} ariaLabel="Report weeks" />);
		expect(screen.getByRole('group', { name: 'Report weeks' })).toBeInTheDocument();
	});

	it('calls onShift with -1 for Previous and 1 for Next, and onLatest for Latest', () => {
		const onShift = vi.fn();
		const onLatest = vi.fn();
		render(<RangeNav {...mid} onShift={onShift} onLatest={onLatest} />);
		fireEvent.click(screen.getByRole('button', { name: 'Previous range' }));
		fireEvent.click(screen.getByRole('button', { name: 'Next range' }));
		fireEvent.click(screen.getByRole('button', { name: 'Latest range' }));
		expect(onShift.mock.calls).toStrictEqual([[-1], [1]]);
		expect(onLatest).toHaveBeenCalledTimes(1);
	});

	it('does not draw Latest without onLatest', () => {
		render(<RangeNav {...mid} onShift={vi.fn()} />);
		expect(screen.queryByText('Latest')).toBeNull();
		expect(screen.getAllByRole('button')).toHaveLength(2);
	});

	it('disables Previous at the start and nothing else', () => {
		render(<RangeNav {...mid} atStart onShift={vi.fn()} onLatest={vi.fn()} />);
		expect(screen.getByRole('button', { name: 'Previous range' })).toBeDisabled();
		expect(screen.getByRole('button', { name: 'Next range' })).toBeEnabled();
		expect(screen.getByRole('button', { name: 'Latest range' })).toBeEnabled();
	});

	it('disables Next and Latest at the end and nothing else', () => {
		render(<RangeNav {...mid} atEnd onShift={vi.fn()} onLatest={vi.fn()} />);
		expect(screen.getByRole('button', { name: 'Previous range' })).toBeEnabled();
		expect(screen.getByRole('button', { name: 'Next range' })).toBeDisabled();
		expect(screen.getByRole('button', { name: 'Latest range' })).toBeDisabled();
	});

	it('does not call a callback of a disabled button', () => {
		const onShift = vi.fn();
		render(<RangeNav label="x" atStart atEnd onShift={onShift} onLatest={onShift} />);
		screen.getAllByRole('button').forEach(b => fireEvent.click(b));
		expect(onShift).not.toHaveBeenCalled();
	});

	it('describes a disabled button by its reason, built with the noun', () => {
		render(<RangeNav label="x" atStart atEnd onShift={vi.fn()} onLatest={vi.fn()} noun="month" />);
		const described = (name: string) => {
			const id = screen.getByRole('button', { name }).getAttribute('aria-describedby');
			return id === null ? null : document.getElementById(id)?.textContent;
		};
		expect(described('Previous month')).toBe('This is the first month.');
		expect(described('Next month')).toBe('This is the last month.');
		expect(described('Latest month')).toBe('You are on the latest month.');
	});

	it('gives an enabled button no reason', () => {
		render(<RangeNav {...mid} onShift={vi.fn()} onLatest={vi.fn()} />);
		for (const button of screen.getAllByRole('button')) {
			expect(button).not.toHaveAttribute('aria-describedby');
		}
	});

	it('uses the toolbar scale: sm (26px) by default, xs (22px) when asked', () => {
		const { rerender } = render(<RangeNav {...mid} onShift={vi.fn()} />);
		expect(screen.getByRole('button', { name: 'Next range' }).className).toContain('py-1');
		rerender(<RangeNav {...mid} onShift={vi.fn()} size="xs" />);
		expect(screen.getByRole('button', { name: 'Next range' }).className).toContain('py-0.5');
	});

	it('reports a missing onShift once and keeps every button off instead of throwing on click', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<RangeNav {...mid} onShift={undefined as never} />);
		for (const button of screen.getAllByRole('button')) {
			expect(button).toBeDisabled();
		}
		expect([...error.mock.calls, ...warn.mock.calls].some(call => String(call[0]).includes('onShift is required'))).toBe(true);
		error.mockRestore();
		warn.mockRestore();
	});

	it('reports an empty noun once and uses "range"', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<RangeNav {...mid} onShift={vi.fn()} noun="  " />);
		expect(screen.getByRole('button', { name: 'Next range' })).toBeInTheDocument();
		expect([...error.mock.calls, ...warn.mock.calls].some(call => String(call[0]).includes('noun must be a non-empty text'))).toBe(true);
		error.mockRestore();
		warn.mockRestore();
	});
});
