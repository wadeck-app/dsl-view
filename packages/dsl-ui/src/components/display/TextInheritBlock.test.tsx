import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Text } from './text/Text.js';

describe('Text tone inherit', () => {
	it('takes the colour of the surrounding text', () => {
		render(<Text text="x" tone="inherit" />);
		expect(screen.getByText('x')).toHaveClass('text-inherit');
		expect(screen.getByText('x').className).not.toContain('text-content');
	});
});

describe('Text block', () => {
	it('draws the run as a block of its own', () => {
		render(<Text text="x" block />);
		expect(screen.getByText('x')).toHaveClass('block');
	});

	it('is an inline run by default', () => {
		render(<Text text="x" />);
		expect(screen.getByText('x').className).not.toMatch(/\bblock\b/);
	});

	it('truncate already is a block: nothing doubled', () => {
		render(<Text text="x" block truncate />);
		expect(screen.getByText('x').className.match(/\bblock\b/g)).toHaveLength(1);
	});

	it('block with a reserve keeps the reserve box and is reported', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		render(<Text text="x" block reserve="8ch" />);
		expect(error.mock.calls.flat().join(' ')).toContain('[Text] block');
	});
});

describe('Text wrap fit', () => {
	it('breaks a long word only where it does not fit (overflow-wrap: anywhere), unlike anywhere (break-all)', () => {
		render(<Text text="x" wrap="fit" />);
		expect(screen.getByText('x')).toHaveClass('[overflow-wrap:anywhere]');
		expect(screen.getByText('x').className).not.toContain('break-all');
	});
});
