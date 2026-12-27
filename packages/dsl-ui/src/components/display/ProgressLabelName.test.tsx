import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Progress } from './feedback/Progress.js';

// The label is shown above the bar; a screen reader must hear it as the NAME of the progressbar, not only as loose text next to it.
describe('Progress label names the bar', () => {
	it('the label is the accessible name of the progressbar', () => {
		render(<Progress label="Search for the call" value={4} max={100} />);
		expect(screen.getByRole('progressbar', { name: 'Search for the call' })).toBeInTheDocument();
	});

	it('an inline bar is named the same way', () => {
		render(<Progress label="Upload" value={40} layout="inline" />);
		expect(screen.getByRole('progressbar', { name: 'Upload' })).toBeInTheDocument();
	});

	it('without a label the bar has no name (nothing is invented)', () => {
		render(<Progress value={4} max={100} />);
		expect(screen.getByRole('progressbar')).not.toHaveAttribute('aria-label');
	});
});
