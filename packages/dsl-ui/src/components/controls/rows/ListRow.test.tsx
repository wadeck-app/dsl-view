import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ListRow, ListRowGroup } from './ListRow.js';

/*
 * A full-width list row (a picker entry, a session in a list). It is one <button> built on the shared Button: the semantics are
 * aria-pressed for `selected` (the chosen row) and aria-current for `current` (the one it is now), neither of which is announced
 * when the caller does not say.
 */

function rows(): HTMLElement[] {
	return screen.getAllByRole('button');
}

describe('ListRow', () => {
	it('is a full-width button with the rich content the caller gives, left-aligned, 32px high at least', () => {
		render(
			<ListRow onClick={() => undefined}>
				<span data-testid="dot" />
				<span>main</span>
			</ListRow>,
		);
		const row = screen.getByRole('button', { name: 'main' });
		expect(row).toHaveAttribute('type', 'button');
		expect(screen.getByTestId('dot').parentElement).toBe(row);
		// Geometry is the contract here: the row fills its container, starts at the left and never gets shorter than 32px (min-h-8).
		expect(row).toHaveClass('w-full', 'min-h-8', 'text-left');
		expect(row.className).toContain('justify-start');
	});

	it('does not carry the geometry of two sizes (it owns its own: size none)', () => {
		render(<ListRow>main</ListRow>);
		const className = screen.getByRole('button').className;
		expect(className).not.toMatch(/\bpx-4\b/);
		expect(className).not.toMatch(/\bpy-2\b/);
	});

	it('calls onClick on a click and onDoubleClick on a double click', () => {
		const onClick = vi.fn();
		const onDoubleClick = vi.fn();
		render(
			<ListRow onClick={onClick} onDoubleClick={onDoubleClick}>
				main
			</ListRow>,
		);
		fireEvent.click(screen.getByRole('button'));
		expect(onClick).toHaveBeenCalledTimes(1);
		expect(onDoubleClick).not.toHaveBeenCalled();
		fireEvent.doubleClick(screen.getByRole('button'));
		expect(onDoubleClick).toHaveBeenCalledTimes(1);
	});

	describe('selected and current', () => {
		it('says nothing about a selection when the caller does not use it', () => {
			render(<ListRow>main</ListRow>);
			expect(screen.getByRole('button')).not.toHaveAttribute('aria-pressed');
			expect(screen.getByRole('button')).not.toHaveAttribute('aria-current');
		});

		it('writes aria-pressed for selected, true and false (a false is a choice that is not this row)', () => {
			const { rerender } = render(<ListRow selected>main</ListRow>);
			expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'true');
			rerender(<ListRow selected={false}>main</ListRow>);
			expect(screen.getByRole('button')).toHaveAttribute('aria-pressed', 'false');
		});

		it('draws the selected row with a left accent border and a tinted fill, both from tokens, and the others without', () => {
			const { rerender } = render(<ListRow selected>main</ListRow>);
			expect(screen.getByRole('button')).toHaveClass('border-l-primary', 'bg-primary-light');
			rerender(<ListRow selected={false}>main</ListRow>);
			expect(screen.getByRole('button')).not.toHaveClass('border-l-primary');
			expect(screen.getByRole('button')).not.toHaveClass('bg-primary-light');
			// The accent border keeps its width at rest (transparent), so selecting a row never shifts its content.
			expect(screen.getByRole('button')).toHaveClass('border-l-2', 'border-transparent');
		});

		it('writes aria-current="true" for current, nothing otherwise, and does not imply selected', () => {
			const { rerender } = render(<ListRow current>main</ListRow>);
			expect(screen.getByRole('button')).toHaveAttribute('aria-current', 'true');
			expect(screen.getByRole('button')).not.toHaveAttribute('aria-pressed');
			expect(screen.getByRole('button')).not.toHaveClass('border-l-primary');
			rerender(<ListRow current={false}>main</ListRow>);
			expect(screen.getByRole('button')).not.toHaveAttribute('aria-current');
		});

		it('tells current from the others by more than colour: a distinct weight', () => {
			const { rerender } = render(<ListRow current>main</ListRow>);
			const current = screen.getByRole('button').className;
			rerender(<ListRow>main</ListRow>);
			expect(screen.getByRole('button').className).not.toBe(current);
		});
	});

	describe('disabled', () => {
		it('does not call back and shows the reason in the dsl-ui tooltip, never a native title', () => {
			const onClick = vi.fn();
			render(
				<ListRow onClick={onClick} disabled disabledReason="Already open elsewhere">
					main
				</ListRow>,
			);
			const row = screen.getByRole('button');
			expect(row).toBeDisabled();
			fireEvent.click(row);
			expect(onClick).not.toHaveBeenCalled();
			expect(screen.getByRole('tooltip')).toHaveTextContent('Already open elsewhere');
			expect(row).not.toHaveAttribute('title');
			// The tooltip wrapper is a span around the row: it must fill the container too, or the row shrinks to its content.
			expect(row.parentElement).toHaveClass('w-full');
			expect(row).toHaveAccessibleDescription('Already open elsewhere');
		});

		it('tells the author a row that is off has no reason, and keeps rendering it disabled', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(<ListRow disabled>main</ListRow>);
			expect(screen.getByRole('button')).toBeDisabled();
			expect(warn).toHaveBeenCalledTimes(1);
			expect(String(warn.mock.calls[0]?.[0])).toMatch(/ListRow.*disabledReason/);
		});

		it('does not warn when the row is off with a reason, or on', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(
				<>
					<ListRow disabled disabledReason="why">
						a
					</ListRow>
					<ListRow>b</ListRow>
				</>,
			);
			expect(warn).not.toHaveBeenCalled();
		});
	});

	describe('autoFocus', () => {
		it('marks the row data-autofocus (read by Dialog and Drawer), not React autoFocus', () => {
			const { rerender } = render(<ListRow autoFocus>main</ListRow>);
			expect(screen.getByRole('button')).toHaveAttribute('data-autofocus');
			rerender(<ListRow>main</ListRow>);
			expect(screen.getByRole('button')).not.toHaveAttribute('data-autofocus');
			rerender(<ListRow autoFocus={false}>main</ListRow>);
			expect(screen.getByRole('button')).not.toHaveAttribute('data-autofocus');
		});
	});

	describe('ariaLabel', () => {
		it('is the accessible name when the content (a dot, a badge, a hint) says too much or too little', () => {
			render(
				<ListRow ariaLabel="Open main, 3 changes">
					<span>main</span>
					<span>3</span>
				</ListRow>,
			);
			expect(screen.getByRole('button', { name: 'Open main, 3 changes' })).toBeInTheDocument();
		});
	});

	describe('data', () => {
		it('renders each key as data-<key>, strings, numbers and booleans as text', () => {
			render(<ListRow data={{ id: 'a1', count: 3, open: true, closed: false, zero: 0, empty: '' }}>main</ListRow>);
			const row = screen.getByRole('button');
			expect(row).toHaveAttribute('data-id', 'a1');
			expect(row).toHaveAttribute('data-count', '3');
			expect(row).toHaveAttribute('data-open', 'true');
			expect(row).toHaveAttribute('data-closed', 'false');
			expect(row).toHaveAttribute('data-zero', '0');
			expect(row).toHaveAttribute('data-empty', '');
		});

		it('cannot override the attributes the row owns', () => {
			render(
				<ListRow data={{ 'dsl-button': 'evil', autofocus: 'x', 'dsl-list-row': 'evil' }} selected>
					main
				</ListRow>,
			);
			const row = screen.getByRole('button');
			expect(row).toHaveAttribute('data-dsl-button', 'chip');
			expect(row).toHaveAttribute('data-dsl-list-row', '');
			expect(row).not.toHaveAttribute('data-autofocus');
		});

		it('names the value that is not a string, a number or a boolean, and keeps the others', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(<ListRow data={{ ok: 'yes', nested: { a: 1 } as unknown as string, list: [1] as unknown as string }}>main</ListRow>);
			const row = screen.getByRole('button');
			expect(row).toHaveAttribute('data-ok', 'yes');
			expect(row).not.toHaveAttribute('data-nested');
			expect(row).not.toHaveAttribute('data-list');
			const messages = warn.mock.calls.map(call => String(call[0]));
			expect(messages.some(m => m.includes('"nested"') && m.includes('ListRow'))).toBe(true);
			expect(messages.some(m => m.includes('"list"'))).toBe(true);
		});

		it('names a key that cannot be an attribute name, and keeps the others', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(<ListRow data={{ 'bad key': 'x', 'Upper': 'x', 'good-key': 'y' }}>main</ListRow>);
			const row = screen.getByRole('button');
			expect(row).toHaveAttribute('data-good-key', 'y');
			expect(row.getAttributeNames().filter(name => name.startsWith('data-'))).toEqual(expect.arrayContaining(['data-good-key', 'data-dsl-button', 'data-dsl-list-row']));
			expect(row).not.toHaveAttribute('data-bad key');
			const messages = warn.mock.calls.map(call => String(call[0]));
			expect(messages.some(m => m.includes('"bad key"'))).toBe(true);
			expect(messages.some(m => m.includes('"Upper"'))).toBe(true);
		});

		it('ignores a null or undefined value without a message, and a data that is not an object with one', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(<ListRow data={{ a: null as unknown as string, b: undefined as unknown as string }}>main</ListRow>);
			expect(screen.getByRole('button')).not.toHaveAttribute('data-a');
			expect(screen.getByRole('button')).not.toHaveAttribute('data-b');
			expect(warn).not.toHaveBeenCalled();
			render(<ListRow data={'text' as unknown as Record<string, string>}>other</ListRow>);
			expect(screen.getByRole('button', { name: 'other' })).toBeInTheDocument();
			expect(String(warn.mock.calls[0]?.[0])).toMatch(/ListRow.*data/);
			render(<ListRow data={[1] as unknown as Record<string, string>}>third</ListRow>);
			expect(screen.getByRole('button', { name: 'third' })).toBeInTheDocument();
		});
	});

	describe('standalone', () => {
		it('is a normal tab stop with no group around it', () => {
			render(<ListRow>main</ListRow>);
			expect(screen.getByRole('button')).toHaveProperty('tabIndex', 0);
		});
	});
});

function Group({ onClick }: { onClick?: () => void }) {
	return (
		<ListRowGroup ariaLabel="Branches">
			<ListRow onClick={onClick}>one</ListRow>
			<ListRow>two</ListRow>
			<ListRow disabled disabledReason="locked">
				three
			</ListRow>
			<ListRow>four</ListRow>
		</ListRowGroup>
	);
}

function tabStops(): string[] {
	return rows()
		.filter(row => (row as HTMLButtonElement).tabIndex === 0)
		.map(row => row.textContent ?? '');
}

describe('ListRowGroup', () => {
	it('is a named group of its rows', () => {
		render(<Group />);
		expect(screen.getByRole('group', { name: 'Branches' })).toBeInTheDocument();
		expect(rows()).toHaveLength(4);
	});

	it('makes one row the tab stop: the first enabled one by default', () => {
		render(<Group />);
		expect(tabStops()).toEqual(['one']);
	});

	it('makes the selected row the tab stop, else the current one, and the first enabled one skips a disabled first row', () => {
		const { rerender } = render(
			<ListRowGroup ariaLabel="x">
				<ListRow>one</ListRow>
				<ListRow current>two</ListRow>
				<ListRow selected>three</ListRow>
			</ListRowGroup>,
		);
		expect(tabStops()).toEqual(['three']);
		rerender(
			<ListRowGroup ariaLabel="x">
				<ListRow>one</ListRow>
				<ListRow current>two</ListRow>
				<ListRow>three</ListRow>
			</ListRowGroup>,
		);
		expect(tabStops()).toEqual(['two']);
		rerender(
			<ListRowGroup ariaLabel="x">
				<ListRow disabled disabledReason="why">
					one
				</ListRow>
				<ListRow>two</ListRow>
			</ListRowGroup>,
		);
		expect(tabStops()).toEqual(['two']);
	});

	it('moves the tab stop to the row that has the focus', () => {
		render(<Group />);
		act(() => screen.getByRole('button', { name: 'four' }).focus());
		expect(tabStops()).toEqual(['four']);
	});

	it('moves the focus with ArrowDown and ArrowUp, skipping a disabled row, and stops at the ends', () => {
		render(<Group />);
		act(() => screen.getByRole('button', { name: 'one' }).focus());
		fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
		expect(document.activeElement).toBe(screen.getByRole('button', { name: 'two' }));
		fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
		expect(document.activeElement).toBe(screen.getByRole('button', { name: 'four' }));
		fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
		expect(document.activeElement).toBe(screen.getByRole('button', { name: 'four' }));
		fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
		expect(document.activeElement).toBe(screen.getByRole('button', { name: 'two' }));
		fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
		fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
		expect(document.activeElement).toBe(screen.getByRole('button', { name: 'one' }));
	});

	it('moves the focus to the first and last enabled rows with Home and End', () => {
		render(<Group />);
		act(() => screen.getByRole('button', { name: 'two' }).focus());
		fireEvent.keyDown(document.activeElement!, { key: 'End' });
		expect(document.activeElement).toBe(screen.getByRole('button', { name: 'four' }));
		fireEvent.keyDown(document.activeElement!, { key: 'Home' });
		expect(document.activeElement).toBe(screen.getByRole('button', { name: 'one' }));
	});

	it('only moves the focus: the selection and the click are the caller\'s', () => {
		const onClick = vi.fn();
		render(<Group onClick={onClick} />);
		act(() => screen.getByRole('button', { name: 'two' }).focus());
		fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
		expect(onClick).not.toHaveBeenCalled();
	});

	it('handles the keys it uses (the page does not scroll) and leaves every other key and any modified arrow alone', () => {
		render(<Group />);
		act(() => screen.getByRole('button', { name: 'one' }).focus());
		expect(fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' })).toBe(false);
		expect(fireEvent.keyDown(document.activeElement!, { key: 'a' })).toBe(true);
		expect(fireEvent.keyDown(document.activeElement!, { key: 'Enter' })).toBe(true);
		act(() => screen.getByRole('button', { name: 'one' }).focus());
		expect(fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown', altKey: true })).toBe(true);
		expect(fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown', ctrlKey: true })).toBe(true);
		expect(document.activeElement).toBe(screen.getByRole('button', { name: 'one' }));
	});

	it('keeps exactly one tab stop when rows are added, removed or switched off afterwards', async () => {
		function Dynamic({ count, offFirst }: { count: number; offFirst?: boolean }) {
			return (
				<ListRowGroup ariaLabel="x">
					{Array.from({ length: count }, (_, index) => (
						<ListRow key={index} disabled={offFirst && index === 0} disabledReason="why">
							{`r${index}`}
						</ListRow>
					))}
				</ListRowGroup>
			);
		}
		const { rerender } = render(<Dynamic count={1} />);
		expect(tabStops()).toEqual(['r0']);
		rerender(<Dynamic count={3} />);
		await waitFor(() => expect(rows()).toHaveLength(3));
		expect(tabStops()).toEqual(['r0']);
		rerender(<Dynamic count={3} offFirst />);
		await waitFor(() => expect(tabStops()).toEqual(['r1']));
		rerender(<Dynamic count={0} />);
		expect(screen.queryAllByRole('button')).toHaveLength(0);
	});

	it('keeps exactly one tab stop when a row appears through its own state, not through the group\'s children', async () => {
		let show: () => void = () => undefined;
		function Late() {
			const [on, setOn] = React.useState(false);
			show = () => setOn(true);
			return on ? <ListRow>late</ListRow> : null;
		}
		render(
			<ListRowGroup ariaLabel="x">
				<ListRow>first</ListRow>
				<Late />
			</ListRowGroup>,
		);
		act(() => show());
		await waitFor(() => expect(rows()).toHaveLength(2));
		await waitFor(() => expect(tabStops()).toEqual(['first']));
	});

	it('keeps one tab stop per group, and the arrows never leave their group', () => {
		render(
			<ListRowGroup ariaLabel="outer">
				<ListRow>a</ListRow>
				<ListRow>b</ListRow>
			</ListRowGroup>,
		);
		render(
			<ListRowGroup ariaLabel="other">
				<ListRow>c</ListRow>
			</ListRowGroup>,
		);
		act(() => screen.getByRole('button', { name: 'b' }).focus());
		fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
		expect(document.activeElement).toBe(screen.getByRole('button', { name: 'b' }));
		expect(tabStops()).toEqual(['b', 'c']);
	});

	it('survives a group with no row, and a missing ariaLabel is reported', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { container } = render(<ListRowGroup ariaLabel="empty">{null}</ListRowGroup>);
		expect(container.querySelector('[role="group"]')).not.toBeNull();
		expect(warn).not.toHaveBeenCalled();
		render(<ListRowGroup ariaLabel="">{null}</ListRowGroup>);
		expect(String(warn.mock.calls[0]?.[0])).toMatch(/ListRowGroup.*ariaLabel/);
	});
});
