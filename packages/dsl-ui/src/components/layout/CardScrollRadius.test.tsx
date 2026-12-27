// A scroller inside a padded Card is not at the card's corner (thumb pushed far from the ends, user feedback 2026-12-22). A lone ScrollArea takes the place of the padding instead:
// it reaches the card edge and keeps the padding as its own inner space. With a header, footer or ribbon, or with several children, the body resets the inherited radius.
import { resolve } from 'node:path';
import { render } from '@testing-library/react';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import { describe, expect, it } from 'vitest';

// @ts-expect-error - plain JS preset, no type declarations
import preset from '../../../tailwind-preset.js';
import { Card } from './cards/Card.js';
import { ScrollArea } from './split/ScrollArea.js';

const body = (container: HTMLElement) => container.querySelector('[data-testid="child"]')!.parentElement as HTMLElement;

describe('Card body scroll radius', () => {
	it.each(['sm', 'md', 'lg'] as const)('resets the inherited scroll radius at padding %s', padding => {
		const { container } = render(<Card padding={padding}><p data-testid="child">a</p></Card>);
		expect(body(container)).toHaveClass('[--scroll-radius:0px]');
	});

	it('keeps the inherited scroll radius edge to edge (padding none)', () => {
		const { container } = render(<Card padding="none"><p data-testid="child">a</p></Card>);
		expect(body(container)).not.toHaveClass('[--scroll-radius:0px]');
	});
});

describe('Card lets a lone ScrollArea take the place of its padding', () => {
	it.each([
		['sm', '[--card-pad:0.75rem]'],
		['md', '[--card-pad:1rem]'],
		['lg', '[--card-pad:1.5rem]'],
	] as const)('publishes the padding length at %s', (padding, cls) => {
		const { container } = render(<Card padding={padding}><ScrollArea data-testid="child">a</ScrollArea></Card>);
		expect(body(container)).toHaveClass(cls);
	});

	const lone = (props: Record<string, unknown>) => {
		const { container } = render(<Card padding="md" {...props}><ScrollArea data-testid="child">a</ScrollArea></Card>);
		return body(container).className;
	};

	it('bleeds on every side, also under a header, a footer and a ribbon: the scrollbar sits at the panel edge whatever surrounds the body', () => {
		for (const props of [{}, { header: 'h' }, { footer: 'f' }, { header: 'h', footer: 'f' }]) {
			const cls = lone(props);
			expect(cls).toContain('mx-[calc(0px_-_var(--card-pad))]');
			expect(cls).toContain('mt-[calc(0px_-_var(--card-pad))]');
			expect(cls).toContain('mb-[calc(0px_-_var(--card-pad))]');
		}
	});

	it('under a ribbon without a header the body has no top padding, so the scroller takes nothing back there', () => {
		const cls = lone({ ribbonLabel: 'r' });
		expect(cls).toContain('mx-[calc(0px_-_var(--card-pad))]');
		expect(cls).not.toContain('mt-[calc');
	});

	it('squares the end that touches a header, a ribbon or a footer (inset 0 there), keeps the radius at the card corners', () => {
		expect(lone({})).not.toMatch(/scroll-inset/);
		expect(lone({ header: 'h' })).toContain('[--scroll-inset-start:0px]');
		expect(lone({ header: 'h' })).not.toContain('[--scroll-inset-end:0px]');
		expect(lone({ footer: 'f' })).toContain('[--scroll-inset-end:0px]');
		expect(lone({ footer: 'f' })).not.toContain('[--scroll-inset-start:0px]');
		expect(lone({ ribbonLabel: 'r' })).toContain('[--scroll-inset-start:0px]');
	});

	it('padding none does not bleed', () => {
		const { container } = render(<Card padding="none"><p data-testid="child">a</p></Card>);
		expect(body(container).className).not.toMatch(/card-pad/);
	});

	it('square drops the radius of the card (and so its scroll radius)', () => {
		const { container } = render(<Card square><p>a</p></Card>);
		const root = container.firstElementChild as HTMLElement;
		expect(root).toHaveClass('rounded-none');
		expect(root).not.toHaveClass('rounded-lg');
	});

	it('the ScrollArea carries its own padding as a length (0 when unpadded) and the marker the card selects', () => {
		const { container } = render(<><ScrollArea data-testid="a" padding="md">a</ScrollArea><ScrollArea data-testid="b">b</ScrollArea></>);
		const a = container.querySelector('[data-testid="a"]')!;
		const b = container.querySelector('[data-testid="b"]')!;
		expect(a).toHaveAttribute('data-scroll-area');
		expect(a).toHaveClass('[--scroll-pad:0.75rem]');
		expect(b).toHaveClass('[--scroll-pad:0px]');
	});

	// Tailwind reads the SOURCE text of Card.tsx, not the rendered class: a prefix kept in another constant (`${SCROLLER}mx-[...]`) compiled to a plain, global `.mx-[...]` utility
	// and the lone scroller never bled in the real shell (user, 2026-12-22). The CSS the shell gets must hold the variant selector, with valid calc() spaces.
	it('the source of Card compiles to the variant rules on the lone scroller, valid calc(), and no plain global utility', async () => {
		const result = await postcss([tailwindcss({ presets: [preset], content: [resolve(__dirname, 'Card.tsx')] })]).process('@tailwind utilities;', { from: undefined });
		const css = result.css;
		expect(css).toMatch(/\[data-scroll-area\]:only-child\s*\{[^}]*margin-left: calc\(0px - var\(--card-pad\)\)/);
		expect(css).toMatch(/\[data-scroll-area\]:only-child\s*\{[^}]*padding-left: calc\(var\(--card-pad\) \+ var\(--scroll-pad,0px\)\)/);
		expect(css).toMatch(/\[data-scroll-area\]:only-child\s*\{[^}]*--scroll-radius: var\(--card-radius\)/);
		expect(css).toMatch(/\[data-scroll-area\]:only-child\s*\{[^}]*--scroll-inset-start: 0px/);
		expect(css).toMatch(/\[data-scroll-area\]:only-child\s*\{[^}]*--scroll-inset-end: 0px/);
		// Every rule that mentions the padding variable is under the variant selector: none is a bare class.
		for (const rule of css.match(/[^{}]+\{[^}]*--card-pad\)[^}]*\}/g) ?? []) {
			expect(rule, 'a bleed rule without the data-scroll-area variant is a global utility').toContain('[data-scroll-area]:only-child');
		}
	});
});
