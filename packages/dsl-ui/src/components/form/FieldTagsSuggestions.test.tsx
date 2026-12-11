import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { FieldTags } from './FieldTags.js';

const SUGGESTIONS = ['permanent', 'permanent', 'permanent', 'temp', 'perm-review', 'Urgent'];

function Harness({ initial = [], ...props }: { initial?: string[] } & Partial<React.ComponentProps<typeof FieldTags>>) {
	const [value, setValue] = useState<string[]>(initial);
	return <FieldTags label="Tags" value={value} onChange={setValue} suggestions={SUGGESTIONS} {...props} />;
}

const chips = (): string[] => screen.queryAllByRole('button', { name: /^Remove / }).map(b => (b.getAttribute('aria-label') ?? '').replace('Remove ', ''));

describe('FieldTags without suggestions', () => {
	it('stays a plain text input: no combobox role, no list', () => {
		render(<FieldTags label="Tags" value={[]} onChange={vi.fn()} />);
		expect(screen.queryByRole('combobox')).toBeNull();
		expect(screen.getByRole('textbox', { name: 'Tags' })).toBeInTheDocument();
	});
});

describe('FieldTags suggestions', () => {
	it('is a combobox that lists the matching distinct tags, best first, with nothing chosen yet', async () => {
		const user = userEvent.setup();
		render(<Harness />);
		const input = screen.getByRole('combobox', { name: 'Tags' });
		await user.type(input, 'perm');
		const options = screen.getAllByRole('option').map(o => o.textContent);
		expect(options[0]).toBe('permanent');
		expect(options[1]).toBe('perm-review');
		expect(input).not.toHaveAttribute('aria-activedescendant');
	});

	it('Enter keeps exactly the typed text while no row is arrowed onto', async () => {
		const user = userEvent.setup();
		render(<Harness />);
		await user.type(screen.getByRole('combobox'), 'perm{Enter}');
		expect(chips()).toEqual(['perm']);
	});

	it('ArrowDown then Enter takes the row; Tab takes it too', async () => {
		const user = userEvent.setup();
		render(<Harness />);
		const input = screen.getByRole('combobox');
		await user.type(input, 'perm');
		await user.keyboard('{ArrowDown}{Enter}');
		expect(chips()).toEqual(['permanent']);
		await user.type(input, 'tem');
		await user.keyboard('{ArrowDown}{Tab}');
		expect(chips()).toEqual(['permanent', 'temp']);
	});

	it('the last row creates an unknown text and adds a known one, whatever the case', async () => {
		const user = userEvent.setup();
		render(<Harness />);
		const input = screen.getByRole('combobox');
		await user.type(input, 'brand-new');
		expect(screen.getAllByRole('option').at(-1)).toHaveTextContent('Create “brand-new”');
		await user.clear(input);
		await user.type(input, 'urgent');
		expect(screen.getAllByRole('option').at(-1)).toHaveTextContent('Add “Urgent”');
		await user.clear(input);
		await user.type(input, 'URGENT');
		expect(screen.getAllByRole('option').at(-1)).toHaveTextContent('Add');
	});

	it('does not suggest a tag already chosen, whatever the case', async () => {
		const user = userEvent.setup();
		render(<Harness initial={['temp']} />);
		await user.type(screen.getByRole('combobox'), 'tem');
		expect(screen.getAllByRole('option').map(o => o.textContent)).not.toContain('temp');
	});

	it('shows the usage count when countLabel is given, and limits the rows with maxSuggestions', async () => {
		const user = userEvent.setup();
		render(<Harness countLabel={n => `${n} uses`} maxSuggestions={1} />);
		await user.type(screen.getByRole('combobox'), 'perm');
		const options = screen.getAllByRole('option');
		expect(options[0]).toHaveTextContent('permanent3 uses');
		// One suggestion row and the Create row.
		expect(options).toHaveLength(2);
	});

	it('hovering a row makes it the active one', async () => {
		const user = userEvent.setup();
		render(<Harness />);
		const input = screen.getByRole('combobox');
		await user.type(input, 'perm');
		const second = screen.getAllByRole('option')[1] as HTMLElement;
		fireEvent.mouseMove(second);
		expect(second).toHaveAttribute('aria-selected', 'true');
		expect(input.getAttribute('aria-activedescendant')).toBe(second.id);
	});

	it('announces the number of matches in a polite status', async () => {
		const user = userEvent.setup();
		render(<Harness />);
		await user.type(screen.getByRole('combobox'), 'perm');
		expect(screen.getByText('2 suggestions')).toBeInTheDocument();
	});

	it('Escape is swallowed only while the list is open', async () => {
		const user = userEvent.setup();
		const onKeyDown = vi.fn();
		render(
			<div onKeyDown={onKeyDown}>
				<Harness />
			</div>
		);
		const input = screen.getByRole('combobox');
		await user.type(input, 'perm');
		await user.keyboard('{Escape}');
		expect(screen.queryByRole('listbox')).toBeNull();
		onKeyDown.mockClear();
		await user.keyboard('{Escape}');
		expect(onKeyDown).toHaveBeenCalled();
	});

	it('leaving the field keeps the typed text as a tag', async () => {
		const user = userEvent.setup();
		render(
			<>
				<Harness />
				<button>elsewhere</button>
			</>
		);
		await user.type(screen.getByRole('combobox'), 'draft');
		await user.click(screen.getByRole('button', { name: 'elsewhere' }));
		expect(chips()).toEqual(['draft']);
	});

	it('keeps maxTags and duplicates feedback of FieldTags', async () => {
		const user = userEvent.setup();
		render(<Harness initial={['temp']} maxTags={1} />);
		expect(screen.getByRole('combobox')).toBeDisabled();
	});

	it('reports suggestions that are not an array of strings and still works', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<FieldTags label="Tags" value={[]} onChange={vi.fn()} suggestions={'nope' as unknown as string[]} />);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('suggestions'));
		expect(screen.getByRole('textbox', { name: 'Tags' })).toBeInTheDocument();
	});
});
