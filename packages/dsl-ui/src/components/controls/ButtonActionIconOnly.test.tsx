import { render, screen } from '@testing-library/react';
import { Check } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ButtonAction } from './buttons/ButtonAction.js';

// Icon-only row actions (Allow / Dismiss as a check and a cross) keep a table from squeezing its text columns: the label stays the accessible name
// and the tooltip, the same contract as the YAML ActionButton.
afterEach(() => {
	vi.restoreAllMocks();
});

describe('ButtonAction iconOnly', () => {
	it('shows only the icon, named by the label', () => {
		const { container } = render(<ButtonAction label="Allow" icon="check" iconOnly />);
		const button = screen.getByRole('button', { name: 'Allow' });
		expect(button.textContent).toBe('');
		expect(container.querySelector('svg')).not.toBeNull();
	});

	it('takes an icon element from a React caller', () => {
		const { container } = render(<ButtonAction label="Allow" icon={<Check data-testid="node-icon" />} iconOnly />);
		expect(container.querySelector('[data-testid="node-icon"]')).not.toBeNull();
		expect(screen.getByRole('button', { name: 'Allow' }).textContent).toBe('');
	});

	it('uses the square icon geometry of its size, like the ActionButton', () => {
		const { rerender } = render(<ButtonAction label="Allow" icon="check" iconOnly size="sm" />);
		const small = screen.getByRole('button', { name: 'Allow' }).className;
		rerender(<ButtonAction label="Allow" icon="check" iconOnly size="md" />);
		const medium = screen.getByRole('button', { name: 'Allow' }).className;
		expect(small).not.toBe(medium);
		expect(small).not.toContain('px-3');
	});

	it('keeps the label as the accessible name even when ariaLabel is given: ariaLabel adds the subject', () => {
		render(<ButtonAction label="Allow" ariaLabel="Allow npm install" icon="check" iconOnly />);
		expect(screen.getByRole('button', { name: 'Allow npm install' })).toBeTruthy();
	});

	it('without an icon it shows the label and says so', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		render(<ButtonAction label="Allow" iconOnly />);
		expect(screen.getByRole('button').textContent).toBe('Allow');
		expect(error).toHaveBeenCalled();
		expect(String(error.mock.calls[0][0])).toContain('iconOnly');
	});

	it('stays an icon while loading (the wait style decides the rest)', () => {
		render(<ButtonAction label="Allow" icon="check" iconOnly loading />);
		expect(screen.getByRole('button', { name: 'Allow' }).textContent).toBe('');
	});
});
