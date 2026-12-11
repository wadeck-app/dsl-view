import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FieldText } from './FieldText.js';

afterEach(() => {
	vi.restoreAllMocks();
});

describe('FieldText mono', () => {
	it('shows the typed text in monospace', () => {
		render(<FieldText label="Id" value="" onChange={vi.fn()} mono />);
		expect(screen.getByRole('textbox')).toHaveClass('font-mono');
	});

	it('is proportional by default', () => {
		render(<FieldText label="Id" value="" onChange={vi.fn()} />);
		expect(screen.getByRole('textbox')).not.toHaveClass('font-mono');
	});
});

describe('FieldText width', () => {
	it.each([
		['sm', 'max-w-[10rem]'],
		['md', 'max-w-[13rem]'],
		['lg', 'max-w-[18rem]'],
		['full', 'max-w-full'],
	] as const)('%s limits the field with %s', (width, cls) => {
		render(<FieldText label="Id" value="" onChange={vi.fn()} width={width} />);
		expect(screen.getByRole('textbox')).toHaveClass(cls);
	});

	it('has no width limit by default', () => {
		render(<FieldText label="Id" value="" onChange={vi.fn()} />);
		expect(screen.getByRole('textbox').className).not.toContain('max-w-');
	});

	it('limits the box around the input when it has an icon or a counter', () => {
		render(<FieldText label="Id" value="" onChange={vi.fn()} width="sm" counter="1/2" />);
		expect(screen.getByRole('textbox').parentElement).toHaveClass('max-w-[10rem]');
		expect(screen.getByRole('textbox').className).not.toContain('max-w-');
	});

	it('reports an unknown width and applies none', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<FieldText label="Id" value="" onChange={vi.fn()} width={'huge' as never} />);
		expect(screen.getByRole('textbox').className).not.toContain('max-w-');
		expect(warn.mock.calls.flat().join(' ')).toContain('[FieldText] unknown width "huge"');
	});
});
