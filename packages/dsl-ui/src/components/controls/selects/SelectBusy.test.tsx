import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { FieldSelect } from '@dsl-ui/components/form/fields/FieldSelect.js';
import { CompactSelect } from './CompactSelect.js';

const options = [
	{ value: '1', label: '1 day' },
	{ value: '2', label: '2 days' },
];

// The two selects wait the same way: a loader in the chevron slot, aria-busy, nothing greyed, a change ignored.
const cases = [
	{
		name: 'FieldSelect',
		view: (busy: boolean, onChange: (v: string) => void) => <FieldSelect label="Finished" value="2" onChange={onChange} options={options} busy={busy} />,
	},
	{
		name: 'CompactSelect',
		view: (busy: boolean, onChange: (v: string) => void) => <CompactSelect ariaLabel="Finished" value="2" onChange={onChange} options={options} busy={busy} />,
	},
];

describe.each(cases)('$name busy', ({ view }) => {
	it('waits in place: aria-busy, a loader instead of the chevron, still enabled, value kept', () => {
		const { container } = render(view(true, vi.fn()));
		const select = screen.getByRole('combobox', { name: 'Finished' });
		expect(select).toHaveAttribute('aria-busy', 'true');
		expect(select).not.toBeDisabled();
		expect(select).toHaveValue('2');
		expect(container.querySelector('[data-loading-icon]')).not.toBeNull();
	});

	it('ignores a change made while it waits', () => {
		const onChange = vi.fn();
		render(view(true, onChange));
		fireEvent.change(screen.getByRole('combobox', { name: 'Finished' }), { target: { value: '1' } });
		expect(onChange).not.toHaveBeenCalled();
	});

	it('is a plain select when it does not wait: no aria-busy, no loader, the change goes through', () => {
		const onChange = vi.fn();
		const { container } = render(view(false, onChange));
		const select = screen.getByRole('combobox', { name: 'Finished' });
		expect(select).not.toHaveAttribute('aria-busy');
		expect(container.querySelector('[data-loading-icon]')).toBeNull();
		fireEvent.change(select, { target: { value: '1' } });
		expect(onChange).toHaveBeenCalledWith('1');
	});
});
