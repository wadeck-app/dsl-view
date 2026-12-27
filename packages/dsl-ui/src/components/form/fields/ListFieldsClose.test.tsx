// The rule "a list that opens shows how to close it", for every field with a list: a visible chevron, Escape, a press outside, leaving the field, a pick
// (or a visible Done for a multi-pick), and a list that does not open by itself on the initial focus of a dialog (it would sit over the footer).
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { Dialog } from '@dsl-ui/components/overlay/Dialog.js';
import { FieldAsyncSelect } from './FieldAsyncSelect.js';
import { FieldAutocomplete } from './FieldAutocomplete.js';
import { FieldMultiSelect } from './FieldMultiSelect.js';
import { FieldTags } from './FieldTags.js';

const OPTIONS = [
	{ value: 'rm', label: 'rm' },
	{ value: 'kill', label: 'kill' },
	{ value: 'chmod', label: 'chmod' },
];

function AsyncField() {
	const [value, setValue] = useState<string | null>(null);
	return <FieldAsyncSelect label="Category" value={value} onChange={setValue} loadOptions={async () => OPTIONS} debounceMs={0} />;
}

function TagsField() {
	const [value, setValue] = useState<string[]>([]);
	return <FieldTags label="Category" value={value} onChange={setValue} suggestions={['rm', 'kill', 'chmod']} />;
}

function MultiField() {
	const [value, setValue] = useState<string[]>([]);
	return <FieldMultiSelect label="Category" options={OPTIONS} value={value} onChange={setValue} />;
}

function AutocompleteField() {
	const [value, setValue] = useState('');
	return <FieldAutocomplete label="Category" options={OPTIONS} value={value} onChange={setValue} />;
}

const list = () => screen.queryByRole('listbox');
const optionsShown = () => waitFor(() => expect(screen.getAllByRole('option').length).toBeGreaterThan(0));

describe.each([
	['FieldAsyncSelect', AsyncField],
	['FieldTags (suggestions)', TagsField],
	['FieldAutocomplete', AutocompleteField],
] as const)('%s: closing the list', (_name, Field) => {
	it('the chevron shows the list, then hides it, and the focus stays in the field', async () => {
		const user = userEvent.setup();
		render(<Field />);
		await user.click(screen.getByRole('button', { name: 'Show options' }));
		await optionsShown();
		expect(document.activeElement).toBe(screen.getByRole('combobox'));
		await user.click(screen.getByRole('button', { name: 'Hide options' }));
		await waitFor(() => expect(list()).toBeNull());
	});

	it('Escape closes it', async () => {
		const user = userEvent.setup();
		render(<Field />);
		await user.click(screen.getByRole('button', { name: 'Show options' }));
		await optionsShown();
		await user.keyboard('{Escape}');
		await waitFor(() => expect(list()).toBeNull());
	});

	it('a press outside closes it', async () => {
		const user = userEvent.setup();
		render(<><Field /><p>Elsewhere</p></>);
		await user.click(screen.getByRole('button', { name: 'Show options' }));
		await optionsShown();
		await user.click(screen.getByText('Elsewhere'));
		await waitFor(() => expect(list()).toBeNull());
	});

	it('leaving the field with Tab closes it', async () => {
		const user = userEvent.setup();
		render(<><Field /><button type="button">Next</button></>);
		await user.click(screen.getByRole('button', { name: 'Show options' }));
		await optionsShown();
		await user.tab();
		await waitFor(() => expect(list()).toBeNull());
	});

	it('a click on the field, which still has the focus after Escape, reopens the list', async () => {
		const user = userEvent.setup();
		render(<Field />);
		await user.click(screen.getByRole('combobox'));
		await optionsShown();
		await user.keyboard('{Escape}');
		await waitFor(() => expect(list()).toBeNull());
		expect(document.activeElement).toBe(screen.getByRole('combobox'));
		await user.click(screen.getByRole('combobox'));
		await optionsShown();
		expect(list()).not.toBeNull();
	});

	it('the chevron stays out of the tab order', () => {
		render(<Field />);
		expect(screen.getByRole('button', { name: 'Show options' })).toHaveAttribute('tabindex', '-1');
	});

	it('the initial focus of a dialog does not open the list over its footer', () => {
		render(
			<Dialog title="Add" open actions={<button type="button">Save</button>}>
				<Field />
			</Dialog>
		);
		expect(document.activeElement).toBe(screen.getByRole('combobox'));
		expect(list()).toBeNull();
	});

	it('Escape in a dialog closes the open list first and the dialog stays; a second Escape reaches the dialog', async () => {
		const user = userEvent.setup();
		let closed = 0;
		render(
			<Dialog title="Add" open onOpenChange={next => { if (!next) closed += 1; }} actions={<button type="button">Save</button>}>
				<Field />
			</Dialog>
		);
		await user.click(screen.getByRole('button', { name: 'Show options' }));
		await optionsShown();
		await user.keyboard('{Escape}');
		await waitFor(() => expect(list()).toBeNull());
		expect(closed).toBe(0);
		await user.keyboard('{Escape}');
		expect(closed).toBe(1);
	});

	it('a click on the field in a dialog does open it', async () => {
		const user = userEvent.setup();
		render(
			<Dialog title="Add" open actions={<button type="button">Save</button>}>
				<Field />
			</Dialog>
		);
		await user.click(screen.getByRole('button', { name: 'Show options' }));
		await optionsShown();
		expect(list()).not.toBeNull();
	});
});

describe('FieldMultiSelect: closing the list', () => {
	it('the field shows a chevron, a click toggles the list and a second click closes it', async () => {
		const user = userEvent.setup();
		render(<MultiField />);
		const field = screen.getByRole('combobox');
		await user.click(field);
		expect(list()).not.toBeNull();
		await user.click(field);
		await waitFor(() => expect(list()).toBeNull());
	});

	it('a visible Done closes it after ticking several options and keeps the choices', async () => {
		const user = userEvent.setup();
		render(<MultiField />);
		await user.click(screen.getByRole('combobox'));
		await user.click(screen.getByRole('option', { name: /rm/ }));
		await user.click(screen.getByRole('option', { name: /kill/ }));
		expect(list()).not.toBeNull();
		await user.click(screen.getByRole('button', { name: 'Done' }));
		await waitFor(() => expect(list()).toBeNull());
		expect(screen.getByRole('combobox')).toHaveTextContent('rm');
		expect(screen.getByRole('combobox')).toHaveTextContent('kill');
	});

	it('Escape closes it', async () => {
		const user = userEvent.setup();
		render(<MultiField />);
		await user.click(screen.getByRole('combobox'));
		await user.keyboard('{Escape}');
		await waitFor(() => expect(list()).toBeNull());
	});

	it('a press outside closes it', async () => {
		const user = userEvent.setup();
		render(<><MultiField /><p>Elsewhere</p></>);
		await user.click(screen.getByRole('combobox'));
		await user.click(screen.getByText('Elsewhere'));
		await waitFor(() => expect(list()).toBeNull());
	});

	it('leaving the field with Tab closes it', async () => {
		const user = userEvent.setup();
		render(<><MultiField /><button type="button">Next</button></>);
		screen.getByRole('combobox').focus();
		await user.keyboard('{ArrowDown}');
		expect(list()).not.toBeNull();
		await user.tab();
		await waitFor(() => expect(list()).toBeNull());
	});
});

describe('every list is capped by the room Radix finds (the body of its dialog)', () => {
	it.each([['FieldAutocomplete', AutocompleteField], ['FieldMultiSelect', MultiField]] as const)('%s', async (_name, Field) => {
		const user = userEvent.setup();
		render(<Field />);
		await user.click(screen.getByRole('combobox'));
		await waitFor(() => expect(list()).not.toBeNull());
		expect(list()?.className).toContain('--radix-popover-content-available-height');
	});
});
