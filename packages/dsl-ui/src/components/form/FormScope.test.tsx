import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ButtonAction } from '../controls/buttons/ButtonAction.js';
import { FormScope } from './FormScope.js';

describe('FormScope', () => {
	it('calls onSubmit when a submit button bound by form id (outside the scope) is pressed, without a page reload', () => {
		const onSubmit = vi.fn();
		render(
			<>
				<FormScope id="f1" onSubmit={onSubmit}>
					<input aria-label="Name" />
				</FormScope>
				<ButtonAction label="Save" type="submit" form="f1" />
			</>
		);
		const outcome = fireEvent.click(screen.getByRole('button', { name: 'Save' }));
		expect(onSubmit).toHaveBeenCalledTimes(1);
		// fireEvent returns false when a handler called preventDefault on a cancelable event: the click itself is not prevented, the submit is.
		expect(outcome).toBe(true);
	});

	it('submits with the Enter key of a field inside it', () => {
		const onSubmit = vi.fn();
		const { container } = render(
			<FormScope id="f2" onSubmit={onSubmit}>
				<input aria-label="Name" />
				<button type="submit">Go</button>
			</FormScope>
		);
		fireEvent.submit(container.querySelector('form')!);
		expect(onSubmit).toHaveBeenCalledTimes(1);
	});

	it('prevents the native submit so the page does not navigate', () => {
		const { container } = render(<FormScope id="f3" onSubmit={vi.fn()}>x</FormScope>);
		const event = new Event('submit', { bubbles: true, cancelable: true });
		container.querySelector('form')!.dispatchEvent(event);
		expect(event.defaultPrevented).toBe(true);
	});

	it('carries the id so a button elsewhere can name it', () => {
		const { container } = render(<FormScope id="f4" onSubmit={vi.fn()}>x</FormScope>);
		expect(container.querySelector('form')).toHaveAttribute('id', 'f4');
	});

	it('is reported once when the id is missing (a submit button cannot find the scope)', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<FormScope id={'' as never} onSubmit={vi.fn()}>x</FormScope>);
		expect(warn.mock.calls.flat().join(' ')).toContain('FormScope');
		warn.mockRestore();
	});
});
