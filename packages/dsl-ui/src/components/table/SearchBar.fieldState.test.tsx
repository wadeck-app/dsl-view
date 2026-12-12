import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '@dsl-ui/components/dev/reportOnce.js';

import { SearchBar } from './SearchBar.js';

beforeEach(() => {
	resetReportedMessages();
});
afterEach(() => {
	vi.restoreAllMocks();
});

describe('SearchBar invalid, onBlur, counter, data', () => {
	it('invalid writes aria-invalid and swaps the normal border for the warning one', () => {
		render(<SearchBar value="" onChange={() => undefined} invalid />);
		const input = screen.getByRole('searchbox');
		expect(input).toHaveAttribute('aria-invalid', 'true');
		expect(input).toHaveClass('border-warning');
		expect(input.className).not.toMatch(/\bborder-border\b/);
	});

	it('is not invalid by default: no aria-invalid, the normal border', () => {
		render(<SearchBar value="" onChange={() => undefined} />);
		const input = screen.getByRole('searchbox');
		expect(input).not.toHaveAttribute('aria-invalid');
		expect(input).toHaveClass('border-border');
	});

	it('calls onBlur when the input loses the focus', () => {
		const onBlur = vi.fn();
		render(<SearchBar value="" onChange={() => undefined} onBlur={onBlur} />);
		fireEvent.blur(screen.getByRole('searchbox'));
		expect(onBlur).toHaveBeenCalledTimes(1);
	});

	it('draws the counter in a status inside the field, and nothing when it is empty or unset', () => {
		const { rerender } = render(<SearchBar value="a" onChange={() => undefined} counter="3 of 12" />);
		const status = screen.getByRole('status');
		expect(status).toHaveTextContent('3 of 12');
		expect(status).toHaveClass('tabular-nums');
		expect(status.parentElement).toBe(screen.getByRole('searchbox').parentElement);
		rerender(<SearchBar value="a" onChange={() => undefined} counter="" />);
		expect(screen.queryByRole('status')).toBeNull();
		rerender(<SearchBar value="a" onChange={() => undefined} />);
		expect(screen.queryByRole('status')).toBeNull();
	});

	it('keeps the counter before the clear button (clear sits further right)', () => {
		render(<SearchBar value="a" onChange={() => undefined} counter="3 of 12" />);
		const status = screen.getByRole('status');
		const clear = screen.getByRole('button', { name: 'Clear search' });
		expect(status).toHaveClass('right-9');
		expect(clear).toHaveClass('right-2');
	});

	it('writes one data attribute per entry on the input', () => {
		render(<SearchBar value="" onChange={() => undefined} data={{ 'search-id': 'x', n: 2, on: true }} />);
		const input = screen.getByRole('searchbox');
		expect(input).toHaveAttribute('data-search-id', 'x');
		expect(input).toHaveAttribute('data-n', '2');
		expect(input).toHaveAttribute('data-on', 'true');
	});

	it('reports and drops a bad key or value', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<SearchBar value="" onChange={() => undefined} data={{ 'Bad Key': 'x', list: ['a'] as never, ok: 'y' }} />);
		const input = screen.getByRole('searchbox');
		expect(input).toHaveAttribute('data-ok', 'y');
		expect(input.getAttributeNames().filter(name => name.startsWith('data-'))).toEqual(['data-ok']);
		expect(warn.mock.calls.map(call => String(call[0])).join('\n')).toMatch(/SearchBar.*Bad Key[\s\S]*SearchBar.*list/);
	});
});
