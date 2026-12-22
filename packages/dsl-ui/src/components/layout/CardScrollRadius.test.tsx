// A scroller inside a padded Card is not at the card's corner (thumb pushed far from the ends, user feedback 2026-12-22). A lone ScrollArea takes the place of the padding instead:
// it reaches the card edge and keeps the padding as its own inner space. With a header, footer or ribbon, or with several children, the body resets the inherited radius.
import { render } from '@testing-library/react';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import { describe, expect, it } from 'vitest';

// @ts-expect-error - plain JS preset, no type declarations
import preset from '../../../tailwind-preset.js';
import { Card } from './Card.js';
import { ScrollArea } from './ScrollArea.js';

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

	it.each([
		['a header', <Card key="h" padding="md" header="h"><p data-testid="child">a</p></Card>],
		['a footer', <Card key="f" padding="md" footer="f"><p data-testid="child">a</p></Card>],
		['a ribbon', <Card key="r" padding="md" ribbonLabel="r"><p data-testid="child">a</p></Card>],
		['padding none', <Card key="n" padding="none"><p data-testid="child">a</p></Card>],
	])('does not bleed with %s', (_name, card) => {
		const { container } = render(card);
		expect(body(container).className).not.toMatch(/card-pad/);
	});

	it('the ScrollArea carries its own padding as a length (0 when unpadded) and the marker the card selects', () => {
		const { container } = render(<><ScrollArea data-testid="a" padding="md">a</ScrollArea><ScrollArea data-testid="b">b</ScrollArea></>);
		const a = container.querySelector('[data-testid="a"]')!;
		const b = container.querySelector('[data-testid="b"]')!;
		expect(a).toHaveAttribute('data-scroll-area');
		expect(a).toHaveClass('[--scroll-pad:0.75rem]');
		expect(b).toHaveClass('[--scroll-pad:0px]');
	});

	// The calc() needs spaces around its operators to be valid CSS: Tailwind must keep the `_` as spaces.
	it('the bleed classes compile to valid calc() expressions', async () => {
		const { container } = render(<Card padding="md"><ScrollArea data-testid="child">a</ScrollArea></Card>);
		const result = await postcss([tailwindcss({ presets: [preset], content: [{ raw: `<div class="${body(container).className}"></div>` }] })]).process('@tailwind utilities;', { from: undefined });
		expect(result.css).toContain('margin: calc(1px - var(--card-pad))');
		expect(result.css).toContain('padding: calc(var(--card-pad) - 1px + var(--scroll-pad,0px))');
		expect(result.css).toContain('--scroll-radius: var(--card-radius)');
	});
});
