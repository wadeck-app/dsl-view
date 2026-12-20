import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HorizontalStack } from './HorizontalStack.js';

afterEach(() => vi.restoreAllMocks());

describe('HorizontalStack reserveControlHeight', () => {
	it('keeps the row at least as tall as a small control', () => {
		const row = render(<HorizontalStack reserveControlHeight>text</HorizontalStack>).container.firstElementChild as HTMLElement;
		expect(row).toHaveClass('min-h-[1.625rem]');
	});

	it('is off by default', () => {
		const row = render(<HorizontalStack>text</HorizontalStack>).container.firstElementChild as HTMLElement;
		expect(row.className).not.toContain('min-h-');
	});

	it('reports a value that is not a boolean and ignores it', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const row = render(<HorizontalStack reserveControlHeight={'yes' as unknown as boolean}>text</HorizontalStack>).container.firstElementChild as HTMLElement;
		expect(row.className).not.toContain('min-h-');
		expect(warn.mock.calls.flat().join(' ')).toContain('[HorizontalStack] reserveControlHeight must be true or false');
	});
});
