import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Banner } from './Banner.js';

describe('Banner overlay', () => {
	it('floats over the top edge: absolute, full width, above its siblings', () => {
		render(<Banner overlay>Slow</Banner>);
		const banner = screen.getByRole('status');
		expect(banner).toHaveClass('absolute', 'inset-x-0', 'top-0', 'z-10');
	});

	it('is in the flow by default', () => {
		render(<Banner>Slow</Banner>);
		const banner = screen.getByRole('status');
		expect(banner).not.toHaveClass('absolute');
		expect(banner.className).not.toMatch(/\bz-10\b/);
	});

	it('keeps the variant look and the role when floating', () => {
		render(<Banner overlay variant="danger">Broken</Banner>);
		const banner = screen.getByRole('alert');
		expect(banner).toHaveClass('bg-danger-bg');
		expect(banner).toHaveAttribute('data-variant', 'danger');
	});
});
