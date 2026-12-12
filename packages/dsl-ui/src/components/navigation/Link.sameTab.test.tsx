import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Link } from './Link.js';

describe('Link sameTab', () => {
	it('an external link opens in a new tab by default', () => {
		render(<Link href="https://example.com/a" label="a" external />);
		expect(screen.getByRole('link', { name: 'a' })).toHaveAttribute('target', '_blank');
	});

	it('with sameTab the absolute link stays in the current tab', () => {
		render(<Link href="https://example.com/a" label="a" external sameTab />);
		const link = screen.getByRole('link', { name: 'a' });
		expect(link).toHaveAttribute('href', 'https://example.com/a');
		expect(link).not.toHaveAttribute('target');
	});

	it('sameTab without external is reported and changes nothing', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Link href="/x" label="x" sameTab />);
		expect(warn.mock.calls.flat().join(' ')).toContain('sameTab');
		expect(screen.getByRole('link', { name: 'x' })).not.toHaveAttribute('target');
		warn.mockRestore();
	});
});
