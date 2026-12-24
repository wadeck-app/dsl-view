// A suggestion list always has an obvious way out: the chevron, Escape, a press outside, leaving the field, and picking an option.
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { Dialog } from '../overlay/Dialog.js';
import { FieldAutocomplete } from './FieldAutocomplete.js';

const OPTIONS = [
	{ value: 'rm', label: 'rm' },
	{ value: 'kill', label: 'kill' },
	{ value: 'chmod', label: 'chmod' },
];

function Harness({ strict = false }: { strict?: boolean }) {
	const [value, setValue] = useState('');
	return (
		<>
			<FieldAutocomplete label="Category" options={OPTIONS} value={value} onChange={setValue} strict={strict} />
			<button type="button">Elsewhere</button>
		</>
	);
}

const list = () => screen.queryByRole('listbox');

describe('FieldAutocomplete: closing the list', () => {
	it('has a chevron toggle: it opens the whole list, then closes it, and the focus stays in the input', async () => {
		const user = userEvent.setup();
		render(<Harness />);
		const chevron = screen.getByRole('button', { name: 'Show options' });
		expect(chevron).toHaveAttribute('aria-expanded', 'false');
		await user.click(chevron);
		expect(list()).not.toBeNull();
		expect(screen.getAllByRole('option')).toHaveLength(3);
		expect(document.activeElement).toBe(screen.getByRole('combobox'));
		const hide = screen.getByRole('button', { name: 'Hide options' });
		expect(hide).toHaveAttribute('aria-expanded', 'true');
		await user.click(hide);
		expect(list()).toBeNull();
		expect(screen.getByRole('button', { name: 'Show options' })).toBeTruthy();
	});

	it('the chevron stays out of the tab order', () => {
		render(<Harness />);
		expect(screen.getByRole('button', { name: 'Show options' })).toHaveAttribute('tabindex', '-1');
	});

	it('Escape closes it', async () => {
		const user = userEvent.setup();
		render(<Harness />);
		await user.click(screen.getByRole('button', { name: 'Show options' }));
		expect(list()).not.toBeNull();
		await user.keyboard('{Escape}');
		expect(list()).toBeNull();
	});

	it('a press outside closes it', async () => {
		const user = userEvent.setup();
		render(<Harness />);
		await user.click(screen.getByRole('button', { name: 'Show options' }));
		await user.click(document.body);
		expect(list()).toBeNull();
	});

	it('leaving the field (blur, Tab to another control) closes it', async () => {
		const user = userEvent.setup();
		render(<Harness />);
		await user.click(screen.getByRole('button', { name: 'Show options' }));
		expect(list()).not.toBeNull();
		await user.tab();
		expect(list()).toBeNull();
	});

	it('a blur event alone closes it', async () => {
		const user = userEvent.setup();
		render(<Harness />);
		await user.click(screen.getByRole('button', { name: 'Show options' }));
		fireEvent.blur(screen.getByRole('combobox'));
		expect(list()).toBeNull();
	});

	it('choosing an option closes it and keeps the choice', async () => {
		const user = userEvent.setup();
		render(<Harness />);
		await user.click(screen.getByRole('button', { name: 'Show options' }));
		await user.click(screen.getByRole('option', { name: 'kill' }));
		expect(list()).toBeNull();
		expect(screen.getByRole('combobox')).toHaveValue('kill');
	});

	it('the chevron shows every option even when one is chosen', async () => {
		const user = userEvent.setup();
		render(<Harness />);
		await user.click(screen.getByRole('button', { name: 'Show options' }));
		await user.click(screen.getByRole('option', { name: 'rm' }));
		await user.click(screen.getByRole('button', { name: 'Show options' }));
		expect(screen.getAllByRole('option')).toHaveLength(3);
	});

	it('the list is capped by the room Radix finds, never a fixed 15rem alone', async () => {
		const user = userEvent.setup();
		render(<Harness />);
		await user.click(screen.getByRole('button', { name: 'Show options' }));
		expect(list()?.className).toContain('--radix-popover-content-available-height');
	});

	it('a disabled field has a disabled chevron', () => {
		render(<FieldAutocomplete label="Category" options={OPTIONS} value="" onChange={() => {}} disabled />);
		expect(screen.getByRole('button', { name: 'Show options' })).toBeDisabled();
	});

	it('inside a Dialog Escape closes the list first and the dialog stays open', async () => {
		const user = userEvent.setup();
		render(
			<Dialog title="Add a bypass" open actions={<button type="button">Add</button>}>
				<Harness />
			</Dialog>
		);
		// The dialog gives its first field the focus, which opens the list: the chevron then says "Hide options".
		expect(list()).not.toBeNull();
		await user.click(screen.getByRole('button', { name: 'Hide options' }));
		expect(list()).toBeNull();
		await user.click(screen.getByRole('button', { name: 'Show options' }));
		expect(list()).not.toBeNull();
		await user.keyboard('{Escape}');
		expect(list()).toBeNull();
		expect(screen.getByRole('dialog')).toBeTruthy();
	});
});
