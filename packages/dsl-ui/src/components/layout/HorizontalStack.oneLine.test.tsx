import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { HorizontalStack } from './HorizontalStack.js';

describe('HorizontalStack oneLine', () => {
	it('wraps its children and shows the first line only', () => {
		render(<HorizontalStack oneLine data-testid="row"><span>name</span><span>folder</span></HorizontalStack>);
		const row = screen.getByTestId('row');
		expect(row).toHaveClass('flex-wrap', 'overflow-hidden', 'min-w-0');
		expect(row.className).toContain('h-[1lh]');
	});

	it('is the same with wrap written too', () => {
		render(<HorizontalStack oneLine wrap data-testid="row"><span>a</span></HorizontalStack>);
		expect(screen.getByTestId('row')).toHaveClass('flex-wrap', 'overflow-hidden');
	});

	it('without oneLine nothing is clipped', () => {
		render(<HorizontalStack wrap data-testid="row"><span>a</span></HorizontalStack>);
		const row = screen.getByTestId('row');
		expect(row).not.toHaveClass('overflow-hidden');
		expect(row.className).not.toContain('h-[1lh]');
	});

	it('works with itemSizes', () => {
		render(<HorizontalStack oneLine itemSizes={['flex', undefined]} data-testid="row"><span>a</span><span>b</span></HorizontalStack>);
		expect(screen.getByTestId('row')).toHaveClass('overflow-hidden');
	});

	it('reports a value that is not true or false and ignores it', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<HorizontalStack oneLine={'yes' as unknown as boolean} data-testid="row"><span>a</span></HorizontalStack>);
		expect((error.mock.calls.flat().join(' ') + warn.mock.calls.flat().join(' '))).toContain('oneLine');
		expect(screen.getByTestId('row')).not.toHaveClass('overflow-hidden');
		error.mockRestore();
		warn.mockRestore();
	});
});
