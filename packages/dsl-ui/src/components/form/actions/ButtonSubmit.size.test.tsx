import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ButtonSubmit } from './ButtonSubmit.js';
import { Form } from '../Form.js';

/* A submit button in a tight row (next to a field) takes the scale of the controls around it, like ButtonAction does. */
describe('ButtonSubmit size', () => {
	const classesOf = (size?: 'xs' | 'sm' | 'md') => {
		render(<Form fields={<div />} actions={<ButtonSubmit label="Confirm" size={size} />} onSubmit={vi.fn()} />);
		return screen.getByRole('button', { name: 'Confirm' }).className;
	};

	it('is small with size sm: the same classes as a small button', () => {
		expect(classesOf('sm')).toContain('text-xs');
	});

	it('keeps the default scale without a size', () => {
		expect(classesOf()).not.toContain('text-xs');
	});
});
