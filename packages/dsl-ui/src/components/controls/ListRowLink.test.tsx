import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { ListRow, ListRowGroup } from './rows/ListRow.js';

/*
 * A row that is a link: `to` (in-app, through AppLink) or `href` (external). Same look as the button row; `aria-current` replaces
 * `aria-pressed`; an off link row is not an anchor and says why. ListRowGroup keeps one tab stop and the arrow keys over both kinds.
 */

function inRouter(node: React.ReactElement) {
	return render(<MemoryRouter>{node}</MemoryRouter>);
}

describe('ListRow as a link', () => {
	it('`to` renders a router anchor with the row look, not a button', () => {
		inRouter(<ListRow to="/runs/7">run 7</ListRow>);
		const row = screen.getByRole('link', { name: 'run 7' });
		expect(row).toHaveAttribute('href', '/runs/7');
		expect(screen.queryByRole('button')).toBeNull();
		expect(row).toHaveClass('w-full', 'min-h-8', 'text-left', 'hover:bg-muted-bg', 'border-l-2');
		expect(row).toHaveAttribute('data-dsl-list-row');
		expect(row).not.toHaveAttribute('aria-pressed');
	});

	it('`href` renders an external anchor that opens in a new tab', () => {
		render(<ListRow href="https://example.com/x">out</ListRow>);
		const row = screen.getByRole('link', { name: 'out' });
		expect(row).toHaveAttribute('href', 'https://example.com/x');
		expect(row).toHaveAttribute('target', '_blank');
		expect(row).toHaveAttribute('rel', 'noopener noreferrer');
	});

	it('selected and current both say aria-current on a link (aria-pressed is not valid on a link) and keep their looks', () => {
		inRouter(
			<>
				<ListRow to="/a" selected>a</ListRow>
				<ListRow to="/b" current>b</ListRow>
				<ListRow to="/c">c</ListRow>
			</>,
		);
		const [a, b, c] = screen.getAllByRole('link');
		expect(a).toHaveAttribute('aria-current', 'true');
		expect(a).toHaveClass('border-l-primary', 'bg-primary-light');
		expect(a).not.toHaveAttribute('aria-pressed');
		expect(b).toHaveAttribute('aria-current', 'true');
		expect(b).toHaveClass('font-semibold');
		expect(c).not.toHaveAttribute('aria-current');
	});

	it('takes ariaLabel, data and autoFocus like a button row', () => {
		inRouter(<ListRow to="/a" ariaLabel="Open a" data={{ 'run-id': 7 }} autoFocus>a</ListRow>);
		const row = screen.getByRole('link', { name: 'Open a' });
		expect(row).toHaveAttribute('data-run-id', '7');
		expect(row).toHaveAttribute('data-autofocus');
	});

	it('a disabled link row is not an anchor, does not navigate, and says why', () => {
		inRouter(<ListRow to="/a" disabled disabledReason="Run deleted">gone</ListRow>);
		expect(screen.queryByRole('link')).toBeNull();
		const row = document.querySelector('[data-dsl-list-row]') as HTMLElement;
		expect(row).toHaveAttribute('aria-disabled', 'true');
		expect(row).not.toHaveAttribute('href');
		expect(row).toHaveAccessibleDescription('Run deleted');
		expect(row.className).not.toContain('hover:bg-muted-bg');
	});

	it('a disabled link row with no reason is reported', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		inRouter(<ListRow to="/noreason" disabled>gone</ListRow>);
		expect(warn.mock.calls.flat().join(' ')).toMatch(/ListRow.*disabledReason/);
	});

	it('`to` and `href` together: reported, `to` wins', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		inRouter(<ListRow to="/in-app" href="https://example.com/both">both</ListRow>);
		const row = screen.getByRole('link', { name: 'both' });
		expect(row).toHaveAttribute('href', '/in-app');
		expect(row).not.toHaveAttribute('target');
		expect(warn.mock.calls.flat().join(' ')).toMatch(/ListRow.*`to` and `href`/);
	});

	it('a link wins over onClick and onDoubleClick: reported, neither is called', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const onClick = vi.fn();
		const onDoubleClick = vi.fn();
		inRouter(<ListRow to="/withclick" onClick={onClick} onDoubleClick={onDoubleClick}>x</ListRow>);
		const row = screen.getByRole('link');
		fireEvent.click(row);
		fireEvent.doubleClick(row);
		expect(onClick).not.toHaveBeenCalled();
		expect(onDoubleClick).not.toHaveBeenCalled();
		expect(warn.mock.calls.flat().join(' ')).toMatch(/ListRow.*onClick/);
	});

	it('an unusable target is reported and the row stays a plain button', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		render(<ListRow href="javascript:alert(1)">bad</ListRow>);
		expect(screen.queryByRole('link')).toBeNull();
		expect(screen.getByRole('button', { name: 'bad' })).toBeInTheDocument();
		expect(error.mock.calls.flat().join(' ')).toContain('ListRow');
	});

	it('without to or href the row is the same button as before', () => {
		render(<ListRow onClick={() => undefined}>b</ListRow>);
		expect(screen.getByRole('button')).toHaveAttribute('data-dsl-list-row');
		expect(screen.queryByRole('link')).toBeNull();
	});
});

describe('ListRowGroup with link rows', () => {
	function group() {
		return inRouter(
			<ListRowGroup ariaLabel="runs">
				<ListRow to="/1">one</ListRow>
				<ListRow to="/2" disabled disabledReason="gone">two</ListRow>
				<ListRow to="/3" current>three</ListRow>
				<ListRow onClick={() => undefined}>four</ListRow>
			</ListRowGroup>,
		);
	}

	it('one tab stop: the current link row; the others are -1; the off row is never a stop', () => {
		group();
		const one = screen.getByRole('link', { name: 'one' });
		const three = screen.getByRole('link', { name: 'three' });
		expect(three.tabIndex).toBe(0);
		expect(one.tabIndex).toBe(-1);
		expect(screen.getByRole('button', { name: 'four' }).tabIndex).toBe(-1);
		expect(document.querySelector('[aria-disabled="true"]')).not.toHaveAttribute('tabindex');
	});

	it('arrows move across link and button rows and skip the off link row', () => {
		group();
		const one = screen.getByRole('link', { name: 'one' });
		one.focus();
		fireEvent.keyDown(one, { key: 'ArrowDown' });
		expect(screen.getByRole('link', { name: 'three' })).toHaveFocus();
		fireEvent.keyDown(screen.getByRole('link', { name: 'three' }), { key: 'ArrowDown' });
		expect(screen.getByRole('button', { name: 'four' })).toHaveFocus();
		fireEvent.keyDown(screen.getByRole('button', { name: 'four' }), { key: 'Home' });
		expect(one).toHaveFocus();
		fireEvent.keyDown(one, { key: 'End' });
		expect(screen.getByRole('button', { name: 'four' })).toHaveFocus();
	});

	it('a row that turns off later stops being a tab stop', () => {
		const { rerender } = inRouter(
			<ListRowGroup ariaLabel="runs">
				<ListRow to="/1" current>one</ListRow>
				<ListRow to="/2">two</ListRow>
			</ListRowGroup>,
		);
		expect(screen.getByRole('link', { name: 'one' }).tabIndex).toBe(0);
		expect(screen.getByRole('link', { name: 'two' }).tabIndex).toBe(-1);
		rerender(
			<MemoryRouter>
				<ListRowGroup ariaLabel="runs">
					<ListRow to="/1" current disabled disabledReason="off">one</ListRow>
					<ListRow to="/2">two</ListRow>
				</ListRowGroup>
			</MemoryRouter>,
		);
		expect(screen.getByRole('link', { name: 'two' }).tabIndex).toBe(0);
	});
});

describe('ListRowGroup bordered and divided', () => {
	it('draws nothing by default', () => {
		render(<ListRowGroup ariaLabel="plain"><ListRow>a</ListRow></ListRowGroup>);
		const className = screen.getByRole('group').className;
		expect(className).not.toMatch(/\bborder\b/);
		expect(className).not.toContain('divide-y');
	});

	it('bordered puts a border, rounded and clipped, around the group, with rows that may shrink and a ring drawn inside', () => {
		render(<ListRowGroup ariaLabel="b" bordered><ListRow>a</ListRow></ListRowGroup>);
		const group = screen.getByRole('group');
		expect(group).toHaveClass('border', 'border-border', 'rounded-md', 'overflow-hidden', 'min-w-0');
		expect(group.className).toContain('focus-visible:ring-inset');
	});

	it('divided puts a line between the rows', () => {
		render(<ListRowGroup ariaLabel="d" divided><ListRow>a</ListRow><ListRow>b</ListRow></ListRowGroup>);
		expect(screen.getByRole('group')).toHaveClass('divide-y', 'divide-border');
	});

	it('anything but the boolean true is ignored and reported', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<ListRowGroup ariaLabel="odd" bordered={'yes' as never} divided={1 as never}><ListRow>a</ListRow></ListRowGroup>);
		const group = screen.getByRole('group');
		expect(group.className).not.toMatch(/\bborder\b/);
		expect(group.className).not.toContain('divide-y');
		const said = warn.mock.calls.flat().join(' ');
		expect(said).toContain('bordered');
		expect(said).toContain('divided');
	});
});
