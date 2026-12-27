import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Text } from './text/Text.js';

// A text only a screen reader reads (a status or an error announced without a visible line).
describe('Text visuallyHidden', () => {
	it('keeps the text in the page for assistive technology and takes no room on screen', () => {
		render(<Text text="Saved" visuallyHidden />);
		expect(screen.getByText('Saved')).toHaveClass('sr-only');
	});

	it('is visible by default', () => {
		render(<Text text="Saved" />);
		expect(screen.getByText('Saved')).not.toHaveClass('sr-only');
	});

	it('combines with live: the announcement is still made', () => {
		render(<Text text="Failed" visuallyHidden live />);
		expect(screen.getByRole('status')).toHaveClass('sr-only');
	});

	it('assertive live makes it an alert', () => {
		render(<Text text="Failed" visuallyHidden live="assertive" />);
		expect(screen.getByRole('alert')).toHaveTextContent('Failed');
	});
});
