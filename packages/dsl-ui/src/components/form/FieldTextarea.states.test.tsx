import { render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { FieldTextarea } from './FieldTextarea.js';

const noop = () => undefined;
const area = (extra: object = {}) => {
	render(<FieldTextarea label="Notes" value="" onChange={noop} {...extra} />);
	return screen.getByRole('textbox');
};

describe('FieldTextarea maxLength', () => {
	it('writes the attribute for a positive whole number', () => {
		expect(area({ maxLength: 280 })).toHaveAttribute('maxlength', '280');
	});

	it('writes nothing without it', () => {
		expect(area()).not.toHaveAttribute('maxlength');
	});

	it.each([0, -3, 2.5, '10', Number.NaN, {}])('reports %j and writes nothing', value => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		expect(area({ maxLength: value })).not.toHaveAttribute('maxlength');
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('[FieldTextarea] maxLength must be a whole number, 1 or more'));
	});
});

describe('FieldTextarea invalid', () => {
	it('marks the control invalid and draws the danger border, without any message', () => {
		const el = area({ invalid: true });
		expect(el).toHaveAttribute('aria-invalid', 'true');
		expect(el.className.split(/\s+/)).toEqual(expect.arrayContaining(['border-danger', 'focus:border-danger', 'focus:ring-danger']));
		expect(el.className.split(/\s+/)).not.toContain('border-border');
		expect(screen.queryByRole('alert')).toBeNull();
	});

	it('is valid by default: no aria-invalid, the normal border', () => {
		const el = area();
		expect(el).not.toHaveAttribute('aria-invalid');
		expect(el.className.split(/\s+/)).toContain('border-border');
	});

	it('invalid false writes nothing', () => {
		expect(area({ invalid: false })).not.toHaveAttribute('aria-invalid');
	});

	it('error still draws its message and marks the control invalid', () => {
		const el = area({ error: 'Too short' });
		expect(el).toHaveAttribute('aria-invalid', 'true');
		expect(screen.getByRole('alert')).toHaveTextContent('Too short');
	});

	it('reports a value that is not a boolean and ignores it', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		expect(area({ invalid: 'yes' })).not.toHaveAttribute('aria-invalid');
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('[FieldTextarea] invalid expects true or false'));
	});
});

describe('FieldTextarea busy', () => {
	it('writes aria-busy while true', () => {
		expect(area({ busy: true })).toHaveAttribute('aria-busy', 'true');
	});

	it.each([undefined, false])('writes nothing for %s', value => {
		expect(area({ busy: value })).not.toHaveAttribute('aria-busy');
	});

	it('does not disable the field: the text stays editable', () => {
		expect(area({ busy: true })).not.toBeDisabled();
	});

	it('reports a value that is not a boolean and ignores it', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		expect(area({ busy: 'yes' })).not.toHaveAttribute('aria-busy');
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('[FieldTextarea] busy expects true or false'));
	});
});
