// A required field that is empty tells its Form: the submit button is off and its tooltip names the field, instead of a generic reason.
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ButtonSave } from './actions/ButtonSave.js';
import { ButtonSubmit } from './actions/ButtonSubmit.js';
import { FieldText } from './fields/FieldText.js';
import { Form } from './Form.js';

function Harness({ button, required = true }: { button: 'save' | 'submit'; required?: boolean }) {
	const [title, setTitle] = useState('');
	return (
		<Form
			initialData={{ title: '' }}
			fields={<FieldText label="Title" value={title} onChange={setTitle} required={required} />}
			actions={button === 'save' ? <ButtonSave /> : <ButtonSubmit />}
			onSubmit={vi.fn()}
		/>
	);
}

describe('required and empty field names itself on the disabled submit button', () => {
	it('ButtonSubmit: off, tooltip "Title: Required"; typing turns it on', () => {
		render(<Harness button="submit" />);
		expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
		expect(screen.getByRole('tooltip')).toHaveTextContent('Title: Required');
		fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Fix it' } });
		expect(screen.getByRole('button', { name: 'Save' })).not.toBeDisabled();
	});

	it('ButtonSave: the missing field comes before "No changes to save"', () => {
		render(<Harness button="save" />);
		expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
		expect(screen.getByRole('tooltip')).toHaveTextContent('Title: Required');
		expect(screen.getByRole('tooltip')).not.toHaveTextContent('No changes');
	});

	it('a field that is not required does not block the button', () => {
		render(<Harness button="submit" required={false} />);
		expect(screen.getByRole('button', { name: 'Save' })).not.toBeDisabled();
	});

	it('a blank (spaces only) text counts as empty', () => {
		render(<Harness button="submit" />);
		fireEvent.change(screen.getByRole('textbox'), { target: { value: '   ' } });
		expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
	});
});
