import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Banner } from './feedback/Banner.js';

describe('Banner data', () => {
	it('writes the data attributes on the banner so a host finds it again', () => {
		render(<Banner data={{ source: 'terminal', count: 2 }}>Slow</Banner>);
		const banner = screen.getByRole('status');
		expect(banner).toHaveAttribute('data-source', 'terminal');
		expect(banner).toHaveAttribute('data-count', '2');
	});

	it('keeps data-variant when data is given', () => {
		render(<Banner variant="warning" data={{ source: 'terminal' }}>Slow</Banner>);
		expect(screen.getByRole('status')).toHaveAttribute('data-variant', 'warning');
	});
});
