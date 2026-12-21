import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { FieldText } from './FieldText.js';
import { FieldTextarea } from './FieldTextarea.js';

const noop = () => undefined;

describe('FieldText invalid', () => {
	it('reports an invalid that is not a boolean with the FieldTextarea message, and draws no invalid state', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<FieldText label="Name" value="" onChange={noop} invalid={'yes' as never} />);
		expect(screen.getByLabelText('Name')).not.toHaveAttribute('aria-invalid');
		expect(warn).toHaveBeenCalledWith('[FieldText] invalid expects true or false (received string): it is ignored.');
	});

	it('true still marks the input invalid, and false or nothing report nothing', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { rerender } = render(<FieldText label="Name" value="" onChange={noop} invalid />);
		expect(screen.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true');
		rerender(<FieldText label="Name" value="" onChange={noop} invalid={false} />);
		rerender(<FieldText label="Name" value="" onChange={noop} />);
		expect(warn).not.toHaveBeenCalled();
	});

	it('FieldTextarea keeps the same message', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<FieldTextarea label="Note" value="" onChange={noop} invalid={'yes' as never} />);
		expect(warn).toHaveBeenCalledWith('[FieldTextarea] invalid expects true or false (received string): it is ignored.');
	});
});

describe('FieldText size with look inherit', () => {
	it('reports a size that look inherit ignores', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<FieldText label="Name" value="" onChange={noop} look="inherit" size="sm" />);
		expect(warn).toHaveBeenCalledWith('[FieldText] look "inherit" has no text size of its own: size is ignored.');
	});

	it('reports nothing for size with the other looks, or for inherit without a size', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { rerender } = render(<FieldText label="Name" value="" onChange={noop} look="field" size="sm" />);
		rerender(<FieldText label="Name" value="" onChange={noop} look="bare" size="sm" />);
		rerender(<FieldText label="Name" value="" onChange={noop} look="inherit" />);
		expect(warn).not.toHaveBeenCalled();
	});

	it('size md and sm still choose the text size in the field look', () => {
		const { rerender } = render(<FieldText label="Name" value="" onChange={noop} size="sm" />);
		expect(screen.getByLabelText('Name')).toHaveClass('text-xs');
		rerender(<FieldText label="Name" value="" onChange={noop} />);
		expect(screen.getByLabelText('Name')).toHaveClass('text-sm');
	});
});

describe('FieldTextarea bare', () => {
	it('still draws the bare look and says it is deprecated in favour of look: bare', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<FieldTextarea label="Note" value="" onChange={noop} bare />);
		expect(screen.getByLabelText('Note')).toHaveClass('bg-transparent');
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('[FieldTextarea] bare is deprecated, use look: bare'));
	});

	it('look: bare alone reports nothing', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<FieldTextarea label="Note" value="" onChange={noop} look="bare" />);
		expect(warn).not.toHaveBeenCalled();
	});
});
