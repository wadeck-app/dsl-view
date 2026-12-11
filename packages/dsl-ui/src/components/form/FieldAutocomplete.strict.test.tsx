import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { FieldAutocomplete } from './FieldAutocomplete.js';

const options = [
	{ value: 'fr', label: 'France' },
	{ value: 'de', label: 'Germany' },
	{ value: 'es', label: 'Spain' },
];

const combobox = () => screen.getByRole('combobox') as HTMLInputElement;
const optionNames = () => screen.queryAllByRole('option').map(o => o.textContent);

describe('FieldAutocomplete showAllOnFocus', () => {
	it('today: focusing with a chosen value lists only the chosen option', () => {
		render(<FieldAutocomplete label="Country" options={options} value="fr" onChange={vi.fn()} />);
		fireEvent.focus(combobox());
		expect(optionNames()).toEqual(['France']);
	});

	it('focusing with a chosen value lists ALL options', () => {
		render(<FieldAutocomplete label="Country" options={options} value="fr" onChange={vi.fn()} showAllOnFocus />);
		fireEvent.focus(combobox());
		expect(optionNames()).toEqual(['France', 'Germany', 'Spain']);
		expect(screen.getByRole('listbox')).toBeInTheDocument();
	});

	it('typing filters again', () => {
		render(<FieldAutocomplete label="Country" options={options} value="fr" onChange={vi.fn()} showAllOnFocus />);
		fireEvent.focus(combobox());
		fireEvent.change(combobox(), { target: { value: 'Ger' } });
		expect(optionNames()).toEqual(['Germany']);
	});

	it('choosing a listed option calls onChange and closes the list', () => {
		const onChange = vi.fn();
		render(<FieldAutocomplete label="Country" options={options} value="fr" onChange={onChange} showAllOnFocus />);
		fireEvent.focus(combobox());
		fireEvent.click(screen.getByRole('option', { name: 'Spain' }));
		expect(onChange).toHaveBeenCalledWith('es');
		expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
	});

	it('the arrows walk the full list', () => {
		render(<FieldAutocomplete label="Country" options={options} value="fr" onChange={vi.fn()} showAllOnFocus />);
		fireEvent.focus(combobox());
		fireEvent.keyDown(combobox(), { key: 'ArrowDown' });
		fireEvent.keyDown(combobox(), { key: 'ArrowDown' });
		expect(screen.getByRole('option', { name: 'Germany' })).toHaveAttribute('id', combobox().getAttribute('aria-activedescendant'));
	});

	it('without a chosen value it lists everything on focus too', () => {
		render(<FieldAutocomplete label="Country" options={options} value="" onChange={vi.fn()} showAllOnFocus />);
		fireEvent.focus(combobox());
		expect(optionNames()).toEqual(['France', 'Germany', 'Spain']);
	});
});

describe('FieldAutocomplete strict', () => {
	it('blur puts back the label of the chosen option', () => {
		const onChange = vi.fn();
		render(<FieldAutocomplete label="Country" options={options} value="fr" onChange={onChange} strict />);
		fireEvent.focus(combobox());
		fireEvent.change(combobox(), { target: { value: 'Franzzz' } });
		expect(combobox().value).toBe('Franzzz');
		fireEvent.blur(combobox());
		expect(combobox().value).toBe('France');
		expect(onChange).not.toHaveBeenCalled();
		expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
	});

	it('blur empties the input when nothing is chosen', () => {
		render(<FieldAutocomplete label="Country" options={options} value="" onChange={vi.fn()} strict />);
		fireEvent.focus(combobox());
		fireEvent.change(combobox(), { target: { value: 'zzz' } });
		fireEvent.blur(combobox());
		expect(combobox().value).toBe('');
	});

	it('Enter without an active row puts the text back and does not choose', () => {
		const onChange = vi.fn();
		render(<FieldAutocomplete label="Country" options={options} value="de" onChange={onChange} strict />);
		fireEvent.focus(combobox());
		fireEvent.change(combobox(), { target: { value: 'Ger' } });
		fireEvent.keyDown(combobox(), { key: 'Enter' });
		expect(combobox().value).toBe('Germany');
		expect(onChange).not.toHaveBeenCalled();
	});

	it('Enter on an active row still chooses it', () => {
		const onChange = vi.fn();
		render(<FieldAutocomplete label="Country" options={options} value="" onChange={onChange} strict />);
		fireEvent.focus(combobox());
		fireEvent.change(combobox(), { target: { value: 'Sp' } });
		fireEvent.keyDown(combobox(), { key: 'ArrowDown' });
		fireEvent.keyDown(combobox(), { key: 'Enter' });
		expect(onChange).toHaveBeenCalledWith('es');
		expect(combobox().value).toBe('Spain');
	});

	it('a text equal to an option label (any case) is that option: blur chooses it', () => {
		const onChange = vi.fn();
		render(<FieldAutocomplete label="Country" options={options} value="fr" onChange={onChange} strict />);
		fireEvent.focus(combobox());
		fireEvent.change(combobox(), { target: { value: 'spain' } });
		fireEvent.blur(combobox());
		expect(onChange).toHaveBeenCalledWith('es');
		expect(combobox().value).toBe('Spain');
	});

	it('clicking an option does not blur-revert it (the input keeps the focus)', () => {
		const onChange = vi.fn();
		render(<FieldAutocomplete label="Country" options={options} value="" onChange={onChange} strict />);
		fireEvent.focus(combobox());
		fireEvent.change(combobox(), { target: { value: 'Ger' } });
		const option = screen.getByRole('option', { name: 'Germany' });
		// A real click presses the mouse first: the option cancels it so the input is not blurred.
		expect(fireEvent.mouseDown(option)).toBe(false);
		fireEvent.click(option);
		expect(onChange).toHaveBeenCalledWith('de');
		expect(combobox().value).toBe('Germany');
	});

	it('without strict a blur keeps the typed text, as before', () => {
		render(<FieldAutocomplete label="Country" options={options} value="fr" onChange={vi.fn()} />);
		fireEvent.focus(combobox());
		fireEvent.change(combobox(), { target: { value: 'Franzzz' } });
		fireEvent.blur(combobox());
		expect(combobox().value).toBe('Franzzz');
	});

	it('keeps the combobox and listbox roles', () => {
		render(<FieldAutocomplete label="Country" options={options} value="" onChange={vi.fn()} strict showAllOnFocus />);
		fireEvent.focus(combobox());
		expect(screen.getByRole('combobox', { name: 'Country' })).toHaveAttribute('aria-expanded', 'true');
		expect(screen.getByRole('listbox')).toBeInTheDocument();
	});
});

describe('FieldAutocomplete onInputChange', () => {
	it('is called with the text while typing', () => {
		const onInputChange = vi.fn();
		render(<FieldAutocomplete label="Country" options={options} value="" onChange={vi.fn()} strict onInputChange={onInputChange} />);
		fireEvent.focus(combobox());
		fireEvent.change(combobox(), { target: { value: 'Ge' } });
		fireEvent.change(combobox(), { target: { value: 'Ger' } });
		expect(onInputChange.mock.calls).toEqual([['Ge'], ['Ger']]);
	});

	it('is not called when the value changes from the host or an option is chosen', () => {
		const onInputChange = vi.fn();
		const { rerender } = render(<FieldAutocomplete label="Country" options={options} value="" onChange={vi.fn()} strict onInputChange={onInputChange} />);
		rerender(<FieldAutocomplete label="Country" options={options} value="fr" onChange={vi.fn()} strict onInputChange={onInputChange} />);
		fireEvent.focus(combobox());
		fireEvent.click(screen.getByRole('option', { name: 'France' }));
		expect(onInputChange).not.toHaveBeenCalled();
	});
});
