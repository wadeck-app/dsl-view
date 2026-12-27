import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Banner } from './feedback/Banner.js';

describe('Banner ariaLabel and announce', () => {
	it('ariaLabel names the banner', () => {
		render(<Banner ariaLabel="Run warnings">Slow</Banner>);
		expect(screen.getByRole('status', { name: 'Run warnings' })).toBeInTheDocument();
	});

	it('announce alert makes a warning banner an alert, keeping its colours', () => {
		render(<Banner variant="warning" announce="alert">Disk almost full</Banner>);
		const banner = screen.getByRole('alert');
		expect(banner).toHaveAttribute('data-variant', 'warning');
	});

	it('announce status makes a danger banner polite', () => {
		render(<Banner variant="danger" announce="status">Old failure</Banner>);
		expect(screen.getByRole('status')).toHaveAttribute('data-variant', 'danger');
		expect(screen.queryByRole('alert')).toBeNull();
	});

	it('without announce the role still follows the variant', () => {
		const { rerender } = render(<Banner variant="danger">x</Banner>);
		expect(screen.getByRole('alert')).toBeInTheDocument();
		rerender(<Banner variant="info">x</Banner>);
		expect(screen.getByRole('status')).toBeInTheDocument();
	});

	it('reports an unknown announce and uses the role of the variant', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(<Banner variant="danger" announce={'loud' as never}>x</Banner>);
		expect(screen.getByRole('alert')).toBeInTheDocument();
		expect(warn.mock.calls.flat().join(' ')).toContain('announce');
	});
});
