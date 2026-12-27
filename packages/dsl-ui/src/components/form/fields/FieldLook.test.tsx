import { render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { FieldText } from './FieldText.js';
import { FieldTextarea } from './FieldTextarea.js';

// FieldText and FieldTextarea share ONE look vocabulary (field, bare, inherit): the same table runs on both.
const noop = () => undefined;
const KINDS: { name: string; make: (extra: object) => React.ReactElement }[] = [
	{ name: 'FieldText', make: extra => <FieldText label="Name" value="" onChange={noop} {...extra} /> },
	{ name: 'FieldTextarea', make: extra => <FieldTextarea label="Name" value="" onChange={noop} {...extra} /> },
];

const control = () => screen.getByRole('textbox');
const classes = (el: Element) => el.className.split(/\s+/);

describe.each(KINDS)('$name look', ({ name, make }) => {
	it('is `field` by default: border, surface fill and a primary focus ring', () => {
		render(make({}));
		expect(classes(control())).toEqual(expect.arrayContaining(['border', 'border-border', 'bg-surface', 'focus:ring-1', 'focus:ring-primary']));
	});

	it('`field` written out is the default', () => {
		const { unmount } = render(make({}));
		const byDefault = control().className;
		unmount();
		render(make({ look: 'field' }));
		expect(control().className).toBe(byDefault);
	});

	it('`bare` draws no border, no fill and no ring', () => {
		render(make({ look: 'bare' }));
		const list = classes(control());
		expect(list).toEqual(expect.arrayContaining(['bg-transparent', 'focus:outline-none']));
		expect(list).not.toContain('border');
		expect(list).not.toContain('bg-surface');
		expect(list).not.toContain('focus:ring-1');
	});

	it('`inherit` takes the parent text (colour and font), no border, no fill, and keeps a focus-visible ring only', () => {
		render(make({ look: 'inherit' }));
		const list = classes(control());
		expect(list).toEqual(expect.arrayContaining(['text-inherit', 'bg-transparent', '[font:inherit]', 'focus-visible:ring-2']));
		expect(list).not.toContain('border');
		expect(list).not.toContain('bg-surface');
		expect(list).not.toContain('text-content');
		expect(list).not.toContain('focus:ring-1');
		expect(list).not.toContain('focus:ring-primary');
		expect(list.some(token => token.startsWith('dark:'))).toBe(false);
	});

	it('`inherit` leaves no font size of its own', () => {
		render(make({ look: 'inherit' }));
		const list = classes(control());
		expect(list.filter(token => /^text-(xs|sm|base|lg)$/.test(token))).toEqual([]);
	});

	it('reports an unknown look, lists the allowed ones and draws the `field` look', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(make({ look: 'fancy' }));
		expect(classes(control())).toContain('bg-surface');
		expect(warn).toHaveBeenCalledWith(expect.stringMatching(new RegExp(`\\[${name}\\] unknown look "fancy".*field, bare, inherit`)));
	});

	it('hideLabel keeps the label as the accessible name in every look', () => {
		render(make({ look: 'inherit', hideLabel: true }));
		expect(screen.getByRole('textbox', { name: 'Name' })).toBeInTheDocument();
		expect(screen.getByText('Name')).toHaveClass('sr-only');
	});
});

describe('FieldTextarea bare (the older spelling of look="bare")', () => {
	it('bare alone is the bare look', () => {
		render(<FieldTextarea label="Name" value="" onChange={noop} bare />);
		expect(classes(control())).toEqual(expect.arrayContaining(['bg-transparent']));
		expect(classes(control())).not.toContain('border');
	});

	it('bare and look="bare" together are the same meaning: only the deprecation is reported, no conflict', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<FieldTextarea label="Name" value="" onChange={noop} bare look="bare" />);
		expect(classes(control())).not.toContain('border');
		expect(warn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('bare is deprecated, use look: bare'));
	});

	it('bare with a different look is reported as a conflict, and look wins', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<FieldTextarea label="Name" value="" onChange={noop} bare look="inherit" />);
		expect(classes(control())).toContain('text-inherit');
		expect(warn).toHaveBeenCalledWith(expect.stringMatching(/\[FieldTextarea\] bare and look="inherit" disagree.*look wins/));
	});

	it('bare false changes nothing', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<FieldTextarea label="Name" value="" onChange={noop} bare={false} look="inherit" />);
		expect(classes(control())).toContain('text-inherit');
		expect(warn).not.toHaveBeenCalled();
	});
});

describe('FieldText look with its other props', () => {
	it('keeps its size scale in the `bare` look', () => {
		render(<FieldText label="Name" value="" onChange={noop} look="bare" size="sm" />);
		expect(classes(control())).toEqual(expect.arrayContaining(['text-xs', 'py-1']));
	});

	it('still writes invalid on a look with no border (aria-invalid only)', () => {
		render(<FieldText label="Name" value="" onChange={noop} look="inherit" invalid />);
		expect(control()).toHaveAttribute('aria-invalid', 'true');
	});
});
