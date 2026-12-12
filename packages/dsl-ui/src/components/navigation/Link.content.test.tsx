import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Link } from './Link.js';

describe('Link content and size', () => {
	it('children replace the drawn text (a search mark inside the anchor) and the name is their text', () => {
		render(
			<Link href="/x" label="build log">
				build <mark>log</mark>
			</Link>,
		);
		const link = screen.getByRole('link', { name: 'build log' });
		expect(link.querySelector('mark')).toHaveTextContent('log');
	});

	it('without children the label is drawn, as before', () => {
		render(<Link href="/x" label="build log" />);
		expect(screen.getByRole('link', { name: 'build log' })).toHaveTextContent('build log');
	});

	it('an unusable target shows the plain label, not the children', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { container } = render(
			<Link href="javascript:alert(1)" label="plain text">
				<mark>marked</mark>
			</Link>,
		);
		expect(screen.queryByRole('link')).toBeNull();
		expect(container).toHaveTextContent('plain text');
		error.mockRestore();
	});

	it('size inherit takes the text size of the line around it', () => {
		render(<Link href="/x" label="a" size="inherit" />);
		const link = screen.getByRole('link', { name: 'a' });
		expect(link).not.toHaveClass('text-sm');
		expect(link).toHaveClass('text-[length:inherit]');
	});

	it('the default size is small, as before', () => {
		render(<Link href="/x" label="a" />);
		expect(screen.getByRole('link', { name: 'a' })).toHaveClass('text-sm');
	});

	it('an unknown size is reported and the default is used', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Link href="/x" label="a" size={'huge' as never} />);
		expect(warn.mock.calls.flat().join(' ')).toContain('unknown size "huge"');
		expect(screen.getByRole('link', { name: 'a' })).toHaveClass('text-sm');
		warn.mockRestore();
	});
});
