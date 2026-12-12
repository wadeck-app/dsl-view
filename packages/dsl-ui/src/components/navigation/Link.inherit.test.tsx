import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Link } from './Link.js';

describe('Link inside a line of text', () => {
	it('variant inherit keeps the colour of the surrounding line, underlined, a little dimmer until hovered', () => {
		render(<Link href="/x" label="x" variant="inherit" />);
		const link = screen.getByRole('link', { name: 'x' });
		expect(link).toHaveClass('text-inherit', 'underline', 'opacity-80', 'hover:opacity-100');
		expect(link).not.toHaveClass('text-primary');
	});

	it('externalIcon false opens in a new tab without drawing the icon', () => {
		const { container } = render(<Link href="https://example.com/x" label="x" external externalIcon={false} />);
		const link = screen.getByRole('link', { name: 'x' });
		expect(link).toHaveAttribute('target', '_blank');
		expect(link).toHaveAttribute('rel', 'noopener noreferrer');
		expect(container.querySelector('svg')).toBeNull();
	});

	it('external still draws its icon by default', () => {
		const { container } = render(<Link href="https://example.com/x" label="x" external />);
		expect(container.querySelector('svg')).not.toBeNull();
	});

	it('an unknown variant is reported and the default look is used', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Link href="/a" label="a" variant={'pink' as never} />);
		expect(warn.mock.calls.flat().join(' ')).toContain('unknown variant "pink"');
		expect(screen.getByRole('link', { name: 'a' })).toHaveClass('text-primary');
		warn.mockRestore();
	});
});
