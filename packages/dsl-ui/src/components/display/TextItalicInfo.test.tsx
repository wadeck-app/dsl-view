import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Text } from './text/Text.js';
import { Icon } from './icons/Icon.js';

describe('Text italic and tone info', () => {
	it('italic slants the run', () => {
		render(<Text text="event" italic />);
		expect(screen.getByText('event')).toHaveClass('italic');
	});

	it('is upright by default', () => {
		render(<Text text="event" />);
		expect(screen.getByText('event')).not.toHaveClass('italic');
	});

	it('tone info draws the info text colour, the same on an Icon', () => {
		render(<Text text="note" tone="info" />);
		expect(screen.getByText('note')).toHaveClass('text-info-text');
		const { container } = render(<Icon name="folder" tone="info" />);
		expect(container.querySelector('svg')).toHaveClass('text-info-text');
	});
});
