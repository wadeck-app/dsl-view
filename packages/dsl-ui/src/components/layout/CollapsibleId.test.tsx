import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Collapsible } from './sections/Collapsible.js';

// A section that a link jumps to (#step-3): it has an id and keeps clear of the sticky bar of the shell when scrolled to.
describe('Collapsible id', () => {
	it('writes the id on the root and keeps room under the shell bar when scrolled to', () => {
		const { container } = render(<Collapsible title="Step" id="step-3"><p>x</p></Collapsible>);
		const root = container.querySelector('#step-3')!;
		expect(root).not.toBeNull();
		expect(root).toHaveClass('scroll-mt-shell-stack');
	});

	it('works for a row that cannot expand too', () => {
		const { container } = render(<Collapsible title="Step" id="step-4" expandable={false}><p>x</p></Collapsible>);
		expect(container.querySelector('#step-4')).toHaveClass('scroll-mt-shell-stack');
	});

	it('has no id and no scroll margin by default', () => {
		const { container } = render(<Collapsible title="Step"><p>x</p></Collapsible>);
		expect(container.querySelector('[id]')?.id ?? '').not.toBe('step-3');
		expect(container.innerHTML).not.toContain('scroll-mt-shell-stack');
	});

	it('forwards data attributes to the root', () => {
		const { container } = render(<Collapsible title="Step" data-step="3"><p>x</p></Collapsible>);
		expect(container.querySelector('[data-step="3"]')).not.toBeNull();
	});

	it('an id that is not a text is reported and ignored', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { container } = render(<Collapsible title="Step" id={{ a: 1 } as never}><p>x</p></Collapsible>);
		expect(container.querySelector('[id="[object Object]"]')).toBeNull();
		expect([...error.mock.calls, ...warn.mock.calls].flat().join(' ')).toContain('id');
	});
});

// The body of a section whose rows bring their own padding and dividers: they must touch the border and the dividers span the full width.
describe('Collapsible padding', () => {
	const body = (container: HTMLElement) => container.querySelector('.overflow-hidden > div') as HTMLElement;

	it('md (default) keeps the body padding', () => {
		const { container } = render(<Collapsible title="S" defaultOpen><p>x</p></Collapsible>);
		expect(body(container)).toHaveClass('px-3', 'py-2');
	});

	it('none removes the body padding and leaves the header as it is', () => {
		const { container } = render(<Collapsible title="S" defaultOpen padding="none"><p>x</p></Collapsible>);
		expect(body(container).className).not.toMatch(/\bp[xy]?-\d/);
		expect(container.querySelector('button')).toHaveClass('px-3', 'py-2');
	});

	it('sm tightens the body padding', () => {
		const { container } = render(<Collapsible title="S" defaultOpen padding="sm"><p>x</p></Collapsible>);
		expect(body(container)).toHaveClass('px-2', 'py-1');
	});

	it('an unknown padding is reported and the default is kept', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { container } = render(<Collapsible title="S" defaultOpen padding={'huge' as never}><p>x</p></Collapsible>);
		expect(body(container)).toHaveClass('px-3');
		expect(warn.mock.calls.flat().join(' ')).toContain('padding');
	});
});
