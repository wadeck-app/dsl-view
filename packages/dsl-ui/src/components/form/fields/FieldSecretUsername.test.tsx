import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { FieldSecret } from './FieldSecret.js';

// The password manager pairs the secret with an account through a username input next to it; the field draws it so the app needs no markup.
describe('FieldSecret username', () => {
	it('draws a hidden read-only username twin before the secret, with the autocomplete tokens a browser pairs', () => {
		const { container } = render(<FieldSecret label="Passphrase" name="passphrase" autoComplete="current-password" username="alice" />);
		const twin = container.querySelector('input[autocomplete="username"]') as HTMLInputElement;
		expect(twin).not.toBeNull();
		expect(twin.value).toBe('alice');
		expect(twin).toHaveAttribute('readonly');
		expect(twin).toHaveAttribute('name', 'username');
		expect(twin).toHaveAttribute('tabindex', '-1');
		expect(twin).toHaveAttribute('aria-hidden', 'true');
		expect(twin.compareDocumentPosition(screen.getByLabelText('Passphrase')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});

	it('is not in the accessibility tree and is not a second textbox', () => {
		render(<FieldSecret label="Passphrase" autoComplete="new-password" username="alice" />);
		expect(screen.queryAllByRole('textbox')).toHaveLength(0);
	});

	it('draws nothing without a username', () => {
		const { container } = render(<FieldSecret label="Passphrase" autoComplete="current-password" />);
		expect(container.querySelector('input[autocomplete="username"]')).toBeNull();
	});

	it('reports a username given while autoComplete is off (no password manager will read it) and draws nothing', () => {
		const error = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { container } = render(<FieldSecret label="Passphrase" username="alice" />);
		expect(container.querySelector('input[autocomplete="username"]')).toBeNull();
		expect(error.mock.calls.flat().join(' ')).toContain('username');
	});
});
