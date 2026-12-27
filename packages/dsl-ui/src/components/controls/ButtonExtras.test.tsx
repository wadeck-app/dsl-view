import { render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ButtonAction } from './buttons/ButtonAction.js';
import { ChipButton } from './buttons/ChipButton.js';

// ButtonAction and ChipButton take the same extras (elementRef, popup, trailingIcon, count, data): one table, so they cannot drift.
type Extras = {
	elementRef?: unknown;
	popup?: unknown;
	trailingIcon?: unknown;
	count?: unknown;
	data?: unknown;
	ariaExpanded?: unknown;
	ariaControls?: unknown;
};

const noop = () => undefined;

const KINDS: { name: string; make: (extras: Extras) => React.ReactElement }[] = [
	{ name: 'ButtonAction', make: extras => <ButtonAction label="Go" {...(extras as object)} /> },
	{ name: 'ChipButton', make: extras => <ChipButton onClick={noop} {...(extras as object)}>Go</ChipButton> },
];

function button(): HTMLButtonElement {
	return screen.getByRole('button') as HTMLButtonElement;
}

describe.each(KINDS)('$name extras', ({ name, make }) => {
	describe('elementRef', () => {
		it('fills a ref object with the button', () => {
			const ref = React.createRef<HTMLButtonElement>();
			render(make({ elementRef: ref }));
			expect(ref.current).toBe(button());
		});

		it('calls a callback ref with the button', () => {
			const seen: (HTMLButtonElement | null)[] = [];
			render(make({ elementRef: (el: HTMLButtonElement | null) => seen.push(el) }));
			expect(seen[0]).toBe(button());
		});

		it('reports something that is not a ref and still renders', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(make({ elementRef: 'not-a-ref' }));
			expect(button()).toBeInTheDocument();
			expect(warn).toHaveBeenCalledWith(expect.stringContaining(`[${name}] elementRef expects a callback or a ref object`));
		});
	});

	describe('popup', () => {
		it.each(['menu', 'dialog', 'listbox', 'tree', 'grid'])('writes aria-haspopup="%s"', value => {
			render(make({ popup: value }));
			expect(button()).toHaveAttribute('aria-haspopup', value);
		});

		it('writes nothing without popup', () => {
			render(make({}));
			expect(button()).not.toHaveAttribute('aria-haspopup');
		});

		it('reports an unknown value, lists the allowed ones and writes nothing', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(make({ popup: 'true' }));
			expect(button()).not.toHaveAttribute('aria-haspopup');
			expect(warn).toHaveBeenCalledWith(expect.stringMatching(new RegExp(`\\[${name}\\] unknown popup "true".*menu, dialog, listbox, tree, grid`)));
		});
	});

	describe('ariaExpanded and ariaControls', () => {
		it('writes both', () => {
			render(make({ ariaExpanded: true, ariaControls: 'panel-1' }));
			expect(button()).toHaveAttribute('aria-expanded', 'true');
			expect(button()).toHaveAttribute('aria-controls', 'panel-1');
		});

		it('writes aria-expanded="false" for false', () => {
			render(make({ ariaExpanded: false }));
			expect(button()).toHaveAttribute('aria-expanded', 'false');
		});
	});

	describe('trailingIcon', () => {
		it.each(['chevron-down', 'chevron-up', 'arrow-up', 'arrow-down', 'arrow-up-down'])('draws %s after the label, hidden from assistive technology', value => {
			render(make({ trailingIcon: value }));
			const svg = button().querySelector('svg');
			expect(svg).not.toBeNull();
			expect(svg).toHaveAttribute('aria-hidden', 'true');
			// After the label: the svg is the last child and the label text comes before it.
			expect(button().lastElementChild).toBe(svg);
			expect(button().textContent).toBe('Go');
			expect(screen.getByRole('button', { name: 'Go' })).toBe(button());
		});

		it('never writes aria-sort (the column header owns it)', () => {
			render(make({ trailingIcon: 'arrow-up-down' }));
			expect(button()).not.toHaveAttribute('aria-sort');
		});

		it('draws nothing without trailingIcon', () => {
			render(make({}));
			expect(button().querySelector('svg')).toBeNull();
		});

		it('reports an unknown value and draws nothing', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(make({ trailingIcon: 'chevron-left' }));
			expect(button().querySelector('svg')).toBeNull();
			expect(warn).toHaveBeenCalledWith(expect.stringMatching(new RegExp(`\\[${name}\\] "chevron-left" is not a trailing icon.*arrow-up-down`)));
		});
	});

	describe('count', () => {
		it('draws a small badge after the label and appends it to the accessible name', () => {
			render(make({ count: 3 }));
			expect(screen.getByRole('button', { name: 'Go, 3' })).toBe(button());
			const badge = button().querySelector('[data-button-count]');
			expect(badge).toHaveTextContent('3');
			expect(badge).toHaveAttribute('aria-hidden', 'true');
			expect(button().lastElementChild).toBe(badge);
		});

		it('draws nothing for 0 and keeps the plain name', () => {
			render(make({ count: 0 }));
			expect(screen.getByRole('button', { name: 'Go' })).toBe(button());
			expect(button().querySelector('[data-button-count]')).toBeNull();
		});

		it.each([-1, 1.5, '3', Number.NaN, {}])('reports %j and draws nothing', value => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(make({ count: value }));
			expect(button().querySelector('[data-button-count]')).toBeNull();
			expect(screen.getByRole('button', { name: 'Go' })).toBe(button());
			expect(warn).toHaveBeenCalledWith(expect.stringContaining(`[${name}] count must be a whole number, 0 or more`));
		});

		it('sits after a trailing icon too, both drawn', () => {
			render(make({ count: 2, trailingIcon: 'chevron-down' }));
			expect(button().querySelector('svg')).not.toBeNull();
			expect(button().querySelector('[data-button-count]')).not.toBeNull();
		});
	});

	describe('data', () => {
		it('writes data-* attributes on the button', () => {
			render(make({ data: { kind: 'sort', 'row-id': 7, open: false } }));
			expect(button()).toHaveAttribute('data-kind', 'sort');
			expect(button()).toHaveAttribute('data-row-id', '7');
			expect(button()).toHaveAttribute('data-open', 'false');
		});

		it('reports a key that cannot be an attribute and a value that is not a scalar, and drops them', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(make({ data: { 'Bad Key': 'x', nested: { a: 1 }, ok: 'yes' } }));
			expect(button()).toHaveAttribute('data-ok', 'yes');
			expect(button().getAttributeNames().filter(attr => attr.startsWith('data-') && attr !== 'data-ok' && attr !== 'data-dsl-button')).toEqual([]);
			expect(warn).toHaveBeenCalledWith(expect.stringContaining(`[${name}] data key "Bad Key"`));
			expect(warn).toHaveBeenCalledWith(expect.stringContaining(`[${name}] data "nested" is object`));
		});

		it('reports a data that is not a map', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(make({ data: ['a'] }));
			expect(warn).toHaveBeenCalledWith(expect.stringContaining(`[${name}] data must be a map`));
		});
	});
});

describe('ButtonAction extras: details of its own', () => {
	it('appends the count to an explicit ariaLabel', () => {
		render(<ButtonAction label="Go" ariaLabel="Go to inbox" count={4} />);
		expect(screen.getByRole('button', { name: 'Go to inbox, 4' })).toBeInTheDocument();
	});

	it('reports trailingIcon and count on an icon-only button and draws neither', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<ButtonAction label="Go" icon="check" iconOnly trailingIcon="chevron-down" count={2} />);
		expect(button().querySelectorAll('svg')).toHaveLength(1);
		expect(button().querySelector('[data-button-count]')).toBeNull();
		expect(screen.getByRole('button', { name: 'Go' })).toBe(button());
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('trailingIcon is not drawn in an icon-only button'));
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('count is not drawn in an icon-only button'));
	});
});

describe('icon-only advice matches the prop', () => {
	it('suggests IconButton for a count, not for a trailingIcon', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<ButtonAction label="Go" icon="check" iconOnly trailingIcon="chevron-down" count={2} />);
		const messages = warn.mock.calls.map(call => String(call[0]));
		const trailing = messages.find(message => message.includes('trailingIcon is not drawn'));
		const counted = messages.find(message => message.includes('count is not drawn'));
		expect(trailing).toContain('Drop iconOnly or trailingIcon.');
		expect(trailing).not.toContain('IconButton');
		expect(counted).toContain('use IconButton for a count');
	});
});

describe('ChipButton extras: details of its own', () => {
	it('appends the count to an explicit aria-label', () => {
		render(<ChipButton onClick={noop} aria-label="Errors" count={4}>Err</ChipButton>);
		expect(screen.getByRole('button', { name: 'Errors, 4' })).toBeInTheDocument();
	});

	it('names a chip whose content is not plain text with a hidden ", <count>" after it', () => {
		render(<ChipButton onClick={noop} count={5}><b>Err</b></ChipButton>);
		expect(button().querySelector('.sr-only')).toHaveTextContent(', 5');
		expect(button().querySelector('[data-button-count]')).toHaveAttribute('aria-hidden', 'true');
	});

	it('reports an ariaExpanded that is not a boolean and writes nothing', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<ChipButton onClick={noop} {...({ ariaExpanded: 'yes' } as object)}>Go</ChipButton>);
		expect(button()).not.toHaveAttribute('aria-expanded');
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('[ChipButton] ariaExpanded expects true or false'));
	});

	it('reports an ariaControls that is not a text and writes nothing', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<ChipButton onClick={noop} {...({ ariaControls: 5 } as object)}>Go</ChipButton>);
		expect(button()).not.toHaveAttribute('aria-controls');
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('[ChipButton] ariaControls expects a text'));
	});

	it('keeps the chip pressed state next to the new attributes', () => {
		render(<ChipButton onClick={noop} active popup="menu" ariaExpanded>Go</ChipButton>);
		expect(button()).toHaveAttribute('aria-pressed', 'true');
		expect(button()).toHaveAttribute('aria-expanded', 'true');
	});
});
