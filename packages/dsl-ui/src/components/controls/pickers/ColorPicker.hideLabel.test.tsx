// agent-manager (AGENT-85): a picker beside a Switch must show no caption, yet keep its name for screen readers.
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ColorPicker } from './ColorPicker.js';

const options = [{ value: 'a', label: 'Red', color: '#f00' }, { value: 'b', label: 'Blue', color: '#00f' }];

describe('ColorPicker hideLabel', () => {
	it.each([false, true])('keeps the label as the accessible name, visually hidden (radio %s)', radio => {
		render(<ColorPicker label="Errors colour" options={options} value="a" onChange={() => {}} radio={radio} hideLabel />);
		const group = screen.getByRole(radio ? 'radiogroup' : 'group', { name: 'Errors colour' });
		expect(group).toBeInTheDocument();
		expect(screen.getByText('Errors colour')).toHaveClass('sr-only');
	});

	it.each([false, true])('shows the caption by default (radio %s)', radio => {
		render(<ColorPicker label="Errors colour" options={options} value="a" onChange={() => {}} radio={radio} />);
		expect(screen.getByText('Errors colour')).not.toHaveClass('sr-only');
	});
});
