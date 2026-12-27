import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { FieldText } from './FieldText.js';

/* A search field that says how many matches it has ("3/12") inside the field, and a tooltip that is not the native title. */
describe('FieldText counter and tooltip', () => {
	it('shows the counter inside the field, at its end, announced politely without taking the focus', () => {
		render(<FieldText label="Find" hideLabel value="a" onChange={vi.fn()} counter="3/12" />);
		const counter = screen.getByText('3/12');
		expect(counter).toHaveAttribute('role', 'status');
		expect(counter.closest('div')).toContainElement(screen.getByRole('textbox', { name: 'Find' }));
	});

	it('keeps the text clear of the counter', () => {
		render(<FieldText label="Find" hideLabel value="a" onChange={vi.fn()} counter="3/12" />);
		expect(screen.getByRole('textbox', { name: 'Find' }).className).toContain('pr-14');
	});

	it('describes the field by its counter', () => {
		render(<FieldText label="Find" hideLabel value="a" onChange={vi.fn()} counter="3/12" />);
		const describedBy = screen.getByRole('textbox', { name: 'Find' }).getAttribute('aria-describedby') ?? '';
		expect(describedBy.split(' ')).toContain(screen.getByText('3/12').id);
	});

	it('draws a tooltip from `title` with the dsl-ui tooltip, never as a native title', () => {
		render(<FieldText label="Find" hideLabel value="" onChange={vi.fn()} title="Matches in this log" />);
		expect(screen.getByRole('textbox', { name: 'Find' })).not.toHaveAttribute('title');
		expect(screen.getByRole('tooltip')).toHaveTextContent('Matches in this log');
	});
});
