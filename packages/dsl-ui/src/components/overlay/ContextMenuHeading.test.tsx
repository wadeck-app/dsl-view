import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ContextMenu } from './ContextMenu.js';
import type { ContextMenuItem } from './ContextMenu.js';

const onTodo = vi.fn();
const onDone = vi.fn();

// Two groups, then a separator and a loose item.
const grouped: ContextMenuItem[] = [
	{ label: 'Todo', heading: true },
	{ label: 'Move to Todo A', onClick: onTodo },
	{ label: 'Move to Todo B', onClick: vi.fn(), disabled: true },
	{ label: 'Move to Todo C', onClick: vi.fn() },
	{ label: 'Done', heading: true },
	{ label: 'Move to Done A', onClick: onDone },
	{ label: 'Move to Done B', onClick: vi.fn() },
	{ label: 'sep', separator: true, onClick: vi.fn() },
	{ label: 'Delete', onClick: vi.fn(), danger: true },
];

const menu = () => screen.getByRole('menu');
const item = (name: string) => screen.getByRole('menuitem', { name });
const press = (key: string) => fireEvent.keyDown(menu(), { key });

function renderOpen(items: ContextMenuItem[] = grouped) {
	return render(<ContextMenu trigger={<button>Menu</button>} items={items} open />);
}

describe('ContextMenu group heading', () => {
	it('draws the label as plain text: not a menuitem, not focusable, not clickable', () => {
		const onOpenChange = vi.fn();
		render(<ContextMenu trigger={<button>Menu</button>} items={[{ label: 'Todo', heading: true }, { label: 'One', onClick: vi.fn() }]} open onOpenChange={onOpenChange} />);
		expect(screen.queryByRole('menuitem', { name: 'Todo' })).toBeNull();
		expect(screen.getAllByRole('menuitem')).toHaveLength(1);
		const heading = screen.getByText('Todo');
		expect(heading.closest('button')).toBeNull();
		expect(heading.hasAttribute('tabindex')).toBe(false);
		heading.focus();
		expect(document.activeElement).not.toBe(heading);
		fireEvent.click(heading);
		expect(onOpenChange).not.toHaveBeenCalled();
	});

	it('never runs the onClick of a heading', () => {
		const onClick = vi.fn();
		renderOpen([{ label: 'Todo', heading: true, onClick }, { label: 'One', onClick: vi.fn() }]);
		fireEvent.click(screen.getByText('Todo'));
		expect(onClick).not.toHaveBeenCalled();
	});

	it('wraps the items after a heading in a group named by it, up to the next heading', () => {
		renderOpen();
		const groups = screen.getAllByRole('group');
		expect(groups).toHaveLength(2);
		expect(screen.getByRole('group', { name: 'Todo' })).toBe(groups[0]);
		expect(screen.getByRole('group', { name: 'Done' })).toBe(groups[1]);
		expect(within(groups[0]).getAllByRole('menuitem').map(el => el.textContent)).toEqual(['Move to Todo A', 'Move to Todo B', 'Move to Todo C']);
		expect(within(groups[1]).getAllByRole('menuitem').map(el => el.textContent)).toEqual(['Move to Done A', 'Move to Done B']);
	});

	it('points aria-labelledby at the heading element', () => {
		renderOpen();
		const group = screen.getByRole('group', { name: 'Todo' });
		const id = group.getAttribute('aria-labelledby');
		expect(id).toBeTruthy();
		expect(document.getElementById(id as string)).toBe(screen.getByText('Todo'));
		expect(document.getElementById(group.getAttribute('aria-labelledby') as string)).not.toBe(screen.getByText('Done'));
	});

	it('ends a group at a separator: the items after it are outside any group', () => {
		renderOpen();
		expect(screen.getByTestId('menu-separator')).toBeInTheDocument();
		expect(screen.getByRole('group', { name: 'Done' })).not.toContainElement(item('Delete'));
		expect(screen.getByRole('group', { name: 'Todo' })).not.toContainElement(item('Delete'));
		expect(screen.getAllByRole('group')).toHaveLength(2);
	});

	it('leaves the items before the first heading outside any group', () => {
		renderOpen([{ label: 'Loose', onClick: vi.fn() }, { label: 'G', heading: true }, { label: 'In', onClick: vi.fn() }]);
		expect(screen.getByRole('group', { name: 'G' })).not.toContainElement(item('Loose'));
		expect(screen.getByRole('group', { name: 'G' })).toContainElement(item('In'));
	});

	it('draws no group for a heading with no item under it, but still draws the heading', () => {
		renderOpen([{ label: 'Empty', heading: true }, { label: 'Full', heading: true }, { label: 'One', onClick: vi.fn() }]);
		expect(screen.getByText('Empty')).toBeInTheDocument();
		expect(screen.getAllByRole('group')).toHaveLength(1);
		expect(screen.getByRole('group', { name: 'Full' })).toContainElement(item('One'));
	});

	it('still runs the click of an item inside a group and closes the menu', () => {
		const onOpenChange = vi.fn();
		const onClick = vi.fn();
		render(<ContextMenu trigger={<button>Menu</button>} items={[{ label: 'G', heading: true }, { label: 'In', onClick }]} open onOpenChange={onOpenChange} />);
		fireEvent.click(item('In'));
		expect(onClick).toHaveBeenCalledTimes(1);
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	it('gives each heading its own id', () => {
		renderOpen();
		const ids = screen.getAllByRole('group').map(g => g.getAttribute('aria-labelledby'));
		expect(new Set(ids).size).toBe(2);
	});
});

describe('ContextMenu keyboard with group headings', () => {
	// Reachable: Todo A, Todo C (B is disabled), Done A, Done B, Delete.
	it('puts the focus on the first item, not the heading, when it opens', () => {
		renderOpen();
		expect(document.activeElement).toBe(item('Move to Todo A'));
	});

	it('ArrowDown walks every reachable item across the groups and wraps', () => {
		renderOpen();
		const seen: (string | null)[] = [document.activeElement?.textContent ?? null];
		for (let i = 0; i < 5; i++) {
			press('ArrowDown');
			seen.push(document.activeElement?.textContent ?? null);
		}
		expect(seen).toEqual(['Move to Todo A', 'Move to Todo C', 'Move to Done A', 'Move to Done B', 'Delete', 'Move to Todo A']);
	});

	it('ArrowUp walks backwards across the groups and wraps', () => {
		renderOpen();
		const seen: (string | null)[] = [];
		for (let i = 0; i < 5; i++) {
			press('ArrowUp');
			seen.push(document.activeElement?.textContent ?? null);
		}
		expect(seen).toEqual(['Delete', 'Move to Done B', 'Move to Done A', 'Move to Todo C', 'Move to Todo A']);
	});

	it('Home and End go to the first and last item, never a heading', () => {
		renderOpen();
		item('Move to Done A').focus();
		press('End');
		expect(document.activeElement).toBe(item('Delete'));
		press('Home');
		expect(document.activeElement).toBe(item('Move to Todo A'));
	});

	it('does not move the focus to a heading with ArrowUp from the first item of a group', () => {
		renderOpen();
		item('Move to Done A').focus();
		press('ArrowUp');
		expect(document.activeElement).toBe(item('Move to Todo C'));
	});

	it('traverses items when a heading comes first and last positions are items', () => {
		renderOpen([{ label: 'H', heading: true }, { label: 'One', onClick: vi.fn() }, { label: 'Two', onClick: vi.fn() }]);
		expect(document.activeElement).toBe(item('One'));
		press('End');
		expect(document.activeElement).toBe(item('Two'));
	});
});

describe('ContextMenu heading authoring problems', () => {
	it.each([
		['an empty label', ''],
		['a blank label', '   '],
		['a number', 3],
		['null', null],
		['undefined', undefined],
		['an object', {}],
	])('reports a heading with %s and draws nothing for it', (_name, label) => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		renderOpen([{ label: label as unknown as string, heading: true }, { label: 'One', onClick: vi.fn() }]);
		expect(error).toHaveBeenCalledTimes(1);
		const message = String(error.mock.calls[0][0]);
		expect(message).toContain('[ContextMenu]');
		expect(message).toContain('heading');
		expect(screen.queryAllByRole('group')).toHaveLength(0);
		expect(screen.getAllByRole('menuitem')).toHaveLength(1);
		expect(document.activeElement).toBe(item('One'));
	});

	it('keeps the items after a dropped heading in the group before it', () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		renderOpen([{ label: 'G', heading: true }, { label: 'A', onClick: vi.fn() }, { label: '', heading: true }, { label: 'B', onClick: vi.fn() }]);
		const group = screen.getByRole('group', { name: 'G' });
		expect(group).toContainElement(item('A'));
		expect(group).toContainElement(item('B'));
	});

	it('reports once the props a heading ignores, naming them, and still draws it', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const items: ContextMenuItem[] = [
			{ label: 'Todo', heading: true, onClick: vi.fn(), icon: <span>i</span>, disabled: true, danger: true },
			{ label: 'One', onClick: vi.fn() },
		];
		const { rerender } = renderOpen(items);
		rerender(<ContextMenu trigger={<button>Menu</button>} items={items} open />);
		expect(warn).toHaveBeenCalledTimes(1);
		const message = String(warn.mock.calls[0][0]);
		for (const name of ['onClick', 'icon', 'disabled', 'danger']) {
			expect(message).toContain(name);
		}
		expect(screen.getByText('Todo')).toBeInTheDocument();
		expect(screen.queryByText('i')).toBeNull();
		expect(screen.getByRole('group', { name: 'Todo' })).toContainElement(item('One'));
	});

	it('does not report a plain heading', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		renderOpen();
		expect(warn).not.toHaveBeenCalled();
		expect(error).not.toHaveBeenCalled();
	});
});

describe('ContextMenu with nothing to focus', () => {
	it('does not crash with only headings and separators, focuses nothing, draws the headings', () => {
		const only: ContextMenuItem[] = [{ label: 'A', heading: true }, { label: 'sep', separator: true, onClick: vi.fn() }, { label: 'B', heading: true }];
		expect(() => renderOpen(only)).not.toThrow();
		expect(screen.getByText('A')).toBeInTheDocument();
		expect(screen.getByText('B')).toBeInTheDocument();
		expect(screen.queryAllByRole('menuitem')).toHaveLength(0);
		for (const key of ['ArrowDown', 'ArrowUp', 'Home', 'End']) {
			expect(() => press(key)).not.toThrow();
		}
		expect(menu().contains(document.activeElement)).toBe(false);
	});

	it('does not crash with a single heading, with an empty list, or with only dropped headings', () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		expect(() => renderOpen([{ label: 'A', heading: true }])).not.toThrow();
		expect(() => press('ArrowDown')).not.toThrow();
		expect(() => renderOpen([])).not.toThrow();
		expect(() => renderOpen([{ label: '', heading: true }])).not.toThrow();
	});
});
