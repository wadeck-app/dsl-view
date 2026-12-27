import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Text } from './Text.js';

describe('Text live', () => {
	it('is not a live region by default', () => {
		const { container } = render(<Text text="plain" />);
		expect(container.querySelector('[role="status"]')).toBeNull();
		expect(container.querySelector('[aria-live]')).toBeNull();
	});

	it('is a polite status region with live', () => {
		render(<Text text="The page could not ask just now" live />);
		const region = screen.getByRole('status');
		expect(region.textContent).toBe('The page could not ask just now');
		expect(region.getAttribute('aria-live')).toBe('polite');
	});

	it('keeps the region when the run has inline children', () => {
		render(
			<Text text="Could not reach " live>
				<Text text="machine-1" mono />
			</Text>,
		);
		expect(screen.getByRole('status').textContent).toBe('Could not reach machine-1');
	});

	it('keeps the region when the run is truncated', () => {
		render(<Text text="a long sentence" live truncate maxWidth="4xs" />);
		expect(screen.getByRole('status').textContent).toBe('a long sentence');
	});
});
