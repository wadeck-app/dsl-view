import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Collapsible } from './Collapsible.js';

// The strip is the contract of `panel`: the toggle row and `trailing` share ONE element carrying these tokens.
function strip(): HTMLElement {
	const toggle = screen.getByRole('button', { name: 'Section' });
	const found = toggle.closest('[data-collapsible-strip]');
	expect(found, 'the toggle is not inside a strip').not.toBeNull();
	return found as HTMLElement;
}

const hasClass = (el: Element, name: string) => el.className.split(/\s+/).includes(name);

describe('Collapsible look', () => {
	it('is plain by default: no strip around the toggle', () => {
		render(<Collapsible title="Section">Body</Collapsible>);
		expect(screen.getByRole('button', { name: 'Section' }).closest('[data-collapsible-strip]')).toBeNull();
	});

	it('plain written out is the same as the default', () => {
		render(<Collapsible title="Section" look="plain">Body</Collapsible>);
		expect(screen.getByRole('button', { name: 'Section' }).closest('[data-collapsible-strip]')).toBeNull();
	});

	it('panel draws the toggle in a muted strip with a bottom border', () => {
		render(<Collapsible title="Section" look="panel">Body</Collapsible>);
		const el = strip();
		expect(hasClass(el, 'bg-muted-bg')).toBe(true);
		expect(hasClass(el, 'border-b')).toBe(true);
		expect(hasClass(el, 'border-border')).toBe(true);
		expect(el.className).not.toContain('dark:');
	});

	it('panel puts the toggle and the trailing node in the same strip', () => {
		render(<Collapsible title="Section" look="panel" trailing={<span data-testid="end">12:00</span>}>Body</Collapsible>);
		expect(strip().contains(screen.getByTestId('end'))).toBe(true);
	});

	it('panel keeps the trailing node outside the toggle (pressing it does not open the body)', () => {
		render(<Collapsible title="Section" look="panel" trailing={<span data-testid="end">12:00</span>}>Body</Collapsible>);
		expect(screen.getByRole('button', { name: 'Section' }).contains(screen.getByTestId('end'))).toBe(false);
	});

	it('panel leaves the body outside the strip, unchanged', () => {
		render(<Collapsible title="Section" look="panel" defaultOpen>Body text</Collapsible>);
		const body = screen.getByText('Body text');
		expect(strip().contains(body)).toBe(false);
		expect(hasClass(body, 'px-3')).toBe(true);
	});

	it('panel keeps opening and closing the body', () => {
		render(<Collapsible title="Section" look="panel">Body text</Collapsible>);
		const toggle = screen.getByRole('button', { name: 'Section' });
		expect(toggle).toHaveAttribute('aria-expanded', 'false');
		fireEvent.click(toggle);
		expect(screen.getByRole('button', { name: 'Section' })).toHaveAttribute('aria-expanded', 'true');
	});

	it('panel also wraps a row with nothing to open, with its trailing node', () => {
		render(<Collapsible title="Section" look="panel" expandable={false} trailing={<span data-testid="end">x</span>}>Body</Collapsible>);
		const el = screen.getByText('Section').closest('[data-collapsible-strip]') as HTMLElement;
		expect(el).not.toBeNull();
		expect(hasClass(el, 'bg-muted-bg')).toBe(true);
		expect(el.contains(screen.getByTestId('end'))).toBe(true);
	});

	it('panel works with bare (the strip still draws; the row keeps its bare text)', () => {
		render(<Collapsible title="Section" look="panel" bare>Body</Collapsible>);
		expect(strip()).toBeInTheDocument();
	});

	it('reports an unknown look, lists the allowed ones and draws the plain look', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Collapsible title="Section" {...({ look: 'fancy' } as object)}>Body</Collapsible>);
		expect(screen.getByRole('button', { name: 'Section' }).closest('[data-collapsible-strip]')).toBeNull();
		expect(warn).toHaveBeenCalledWith(expect.stringMatching(/\[Collapsible\] unknown look "fancy".*plain, panel/));
	});
});
