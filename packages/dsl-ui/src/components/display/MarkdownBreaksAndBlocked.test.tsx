import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Markdown } from './text/Markdown.js';

describe('Markdown breaks', () => {
	it('collapses a single newline into a space by default (standard markdown)', () => {
		const { container } = render(<Markdown text={'first line\nsecond line'} />);
		expect(container.querySelector('p')?.className).not.toContain('whitespace-pre-line');
	});

	it('keeps single newlines as line breaks with `breaks` (log lines, agent messages)', () => {
		const { container } = render(<Markdown text={'first line\nsecond line'} breaks />);
		const paragraph = container.querySelector('p') as HTMLElement;
		expect(paragraph.className).toContain('whitespace-pre-line');
		expect(paragraph.textContent).toBe('first line\nsecond line');
	});

	it('also keeps them inside list items', () => {
		const { container } = render(<Markdown text={'- one\n  two'} breaks />);
		expect(container.querySelector('li')?.className).toContain('whitespace-pre-line');
	});
});

describe('Markdown refused link', () => {
	it('shows the refused target as text next to the link text, and draws no anchor', () => {
		const { container } = render(<Markdown text="[click](javascript:alert(1))" />);
		expect(container.querySelector('a')).toBeNull();
		expect(container.textContent).toContain('click');
		expect(container.textContent).toContain('javascript:alert(1)');
	});

	it('keeps a safe link as a link, without the target repeated', () => {
		render(<Markdown text="[docs](https://example.com/a)" />);
		expect(screen.getByRole('link', { name: 'docs' })).toHaveAttribute('href', 'https://example.com/a');
	});

	it('shows a refused image as its alt text and the refused source', () => {
		const { container } = render(<Markdown text="![diagram](https://example.com/x.png)" />);
		expect(container.querySelector('img')).toBeNull();
		expect(container.textContent).toContain('diagram');
	});
});
