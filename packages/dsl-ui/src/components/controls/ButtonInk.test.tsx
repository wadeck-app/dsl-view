import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Button } from './buttons/_Button.js';

describe('Button primary ink', () => {
	it('reads its text colour from the primary ink token, not a fixed white', () => {
		render(<Button>Approve</Button>);
		const button = screen.getByRole('button', { name: 'Approve' });
		expect(button.className).toContain('text-primary-ink');
		expect(button.className).not.toContain('text-white');
	});

	it('marks itself as a dsl-ui button with its variant, so tooling can tell it from a hand-made one', () => {
		render(<Button variant="danger">Delete</Button>);
		expect(screen.getByRole('button', { name: 'Delete' })).toHaveAttribute('data-dsl-button', 'danger');
	});
});
