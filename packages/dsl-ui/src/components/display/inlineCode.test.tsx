import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderInlineCode } from './inlineCode.js';

function html(text: string): string {
	const { container } = render(<span>{renderInlineCode(text)}</span>);
	return container.innerHTML;
}

describe('renderInlineCode', () => {
	it('returns plain text unchanged', () => {
		expect(html('no code here')).toBe('<span>no code here</span>');
	});

	it('renders a backtick piece as a monospace code element', () => {
		const { container } = render(<span>{renderInlineCode('Run `npm test` now')}</span>);
		const code = container.querySelector('code');
		expect(code?.textContent).toBe('npm test');
		expect(code?.className).toContain('font-mono');
		expect(container.textContent).toBe('Run npm test now');
	});

	it('handles several pieces', () => {
		const { container } = render(<span>{renderInlineCode('`a` and `b`')}</span>);
		expect(Array.from(container.querySelectorAll('code')).map(c => c.textContent)).toEqual(['a', 'b']);
	});

	it('keeps an unmatched backtick as written', () => {
		expect(html('a ` b')).toBe('<span>a ` b</span>');
	});

	it('keeps an empty pair as written', () => {
		expect(html('a `` b')).toBe('<span>a `` b</span>');
	});

	it('never interprets HTML inside a piece', () => {
		const { container } = render(<span>{renderInlineCode('`<b>x</b>`')}</span>);
		expect(container.querySelector('b')).toBeNull();
		expect(container.querySelector('code')?.textContent).toBe('<b>x</b>');
	});
});
