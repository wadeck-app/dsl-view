import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ButtonSubmit } from './actions/ButtonSubmit.js';
import { Form } from './Form.js';
import { FormMessages } from './FormMessages.js';

/*
 * A page that reports the failure of the last attempt ("wrong PIN") must let the user try again: an error message that is about the last
 * attempt, not about the data, says `blocks: false`. And FormMessages draws it.
 */
describe('Form messages that do not block', () => {
	const form = (messages: Parameters<typeof Form>[0]['messages'], onSubmit = vi.fn().mockResolvedValue(undefined)) =>
		render(<Form fields={<div />} actions={<ButtonSubmit label="Confirm" />} onSubmit={onSubmit} messages={messages} />);

	it('still blocks on an error by default', () => {
		form([{ severity: 'error', text: 'Wrong PIN' }]);
		expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled();
	});

	it('keeps the submit available for an error that says it does not block, and submits', () => {
		const onSubmit = vi.fn().mockResolvedValue(undefined);
		const { container } = form([{ severity: 'error', text: 'Wrong PIN', blocks: false }], onSubmit);
		expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled();
		fireEvent.submit(container.querySelector('form')!);
		expect(onSubmit).toHaveBeenCalledTimes(1);
	});

	it('blocks again as soon as one blocking error is among the messages', () => {
		form([{ severity: 'error', text: 'Wrong PIN', blocks: false }, { severity: 'error', text: 'Name is required' }]);
		expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled();
	});

	// FormMessages (a field of the form) is what draws them: a non-blocking error shows there as an alert like any other.
	it('is drawn by FormMessages as an alert, and the submit stays available', () => {
		render(<Form fields={<FormMessages />} actions={<ButtonSubmit label="Confirm" />} onSubmit={vi.fn()} messages={[{ severity: 'error', text: 'Wrong PIN', blocks: false }]} />);
		expect(screen.getByRole('alert')).toHaveTextContent('Wrong PIN');
		expect(screen.getByRole('button', { name: 'Confirm' })).toBeEnabled();
	});
});
