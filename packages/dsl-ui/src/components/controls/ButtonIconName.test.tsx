import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Check } from 'lucide-react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ButtonLink } from '../navigation/ButtonLink.js';
import { ButtonAction } from './buttons/ButtonAction.js';
import { IconButton } from './buttons/IconButton.js';

// The `icon` of a button is a node for a React caller and a NAME for a YAML page (one vocabulary with Badge and Section): a name used to be
// drawn as text ("check" next to the label), because the prop was handed to React as it came.
afterEach(() => {
	vi.restoreAllMocks();
});

describe('icon by name on the button family', () => {
	it('ButtonAction draws the icon of a name, not the word', () => {
		const { container } = render(<ButtonAction label="Save" icon="check" />);
		expect(container.querySelector('svg')).not.toBeNull();
		expect(screen.getByRole('button').textContent).toBe('Save');
	});

	it('ButtonAction still takes a node', () => {
		const { container } = render(<ButtonAction label="Save" icon={<Check data-testid="node-icon" />} />);
		expect(container.querySelector('[data-testid="node-icon"]')).not.toBeNull();
	});

	// A string that is not a name (a text glyph such as "+" that callers passed until 485) keeps being drawn as the text it always was, and is
	// reported: swapping it for another icon (the external-link fallback) changed a production screen without a word.
	it('ButtonAction keeps a string that is not an icon name as text and reports it', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { container } = render(<ButtonAction label="Save" icon="no-such-icon" />);
		expect(screen.getByRole('button').textContent).toBe('no-such-iconSave');
		expect(container.querySelector('svg')).toBeNull();
		expect(error).toHaveBeenCalled();
		expect(String(error.mock.calls[0][0])).toContain('no-such-icon');
	});

	it('IconButton keeps a text glyph as text', () => {
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { container } = render(<IconButton icon="+" aria-label="Zoom in" />);
		expect(screen.getByRole('button', { name: 'Zoom in' }).textContent).toBe('+');
		expect(container.querySelector('svg')).toBeNull();
	});

	it('ButtonAction with an empty name draws no icon', () => {
		const { container } = render(<ButtonAction label="Save" icon="" />);
		expect(container.querySelector('svg')).toBeNull();
	});

	it('IconButton draws the icon of a name', () => {
		const { container } = render(<IconButton icon="check" aria-label="Confirm" />);
		expect(container.querySelector('svg')).not.toBeNull();
		expect(screen.getByRole('button', { name: 'Confirm' }).textContent).toBe('');
	});

	it('ButtonLink draws the icon of a name, enabled and off', () => {
		const { container, rerender } = render(
			<MemoryRouter>
				<ButtonLink to="/x" label="Open" icon="check" />
			</MemoryRouter>,
		);
		expect(container.querySelector('a svg')).not.toBeNull();
		expect(container.textContent).toBe('Open');
		rerender(
			<MemoryRouter>
				<ButtonLink to="/x" label="Open" icon="check" disabled disabledReason="No access" />
			</MemoryRouter>,
		);
		expect(container.querySelector('span[aria-disabled="true"] svg')).not.toBeNull();
	});
});
