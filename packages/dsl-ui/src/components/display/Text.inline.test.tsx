import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Text } from './Text.js';

let scrollWidth = 0;
let clientWidth = 0;

beforeEach(() => {
	scrollWidth = 0;
	clientWidth = 0;
	Object.defineProperty(HTMLElement.prototype, 'scrollWidth', { configurable: true, get: () => scrollWidth });
	Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => clientWidth });
	vi.stubGlobal(
		'ResizeObserver',
		class {
			observe(): void {}
			unobserve(): void {}
			disconnect(): void {}
		},
	);
});

afterEach(() => {
	delete (HTMLElement.prototype as unknown as Record<string, unknown>).scrollWidth;
	delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth;
});

describe('Text with inline Text children', () => {
	it('renders the text then the children in one inline run', () => {
		const { container } = render(
			<Text text="Run ">
				<Text text="npm test" mono />
				<Text text=" first" />
			</Text>,
		);
		expect(container.children).toHaveLength(1);
		const outer = container.firstElementChild as HTMLElement;
		expect(outer.tagName).toBe('SPAN');
		expect(outer.textContent).toBe('Run npm test first');
		// The children are spans nested in the outer span, after the leading words.
		expect(outer.firstChild?.textContent).toBe('Run ');
		expect(outer.children).toHaveLength(2);
		expect(outer.children[0].classList.contains('font-mono')).toBe(true);
	});

	it('allows a sentence that starts with a child (empty text)', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { container } = render(
			<Text text="">
				<Text text="main" mono />
				<Text text=" is the branch" />
			</Text>,
		);
		expect(container.textContent).toBe('main is the branch');
		expect(error).not.toHaveBeenCalled();
		expect(warn).not.toHaveBeenCalled();
	});

	// text stays required (the static check keeps catching a Text without it): an empty string starts a sentence with a child.
	it('allows an empty text when the sentence starts with a child', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { container } = render(
			<Text text="">
				<Text text="main" mono />
			</Text>,
		);
		expect(container.textContent).toBe('main');
		expect(error).not.toHaveBeenCalled();
		expect(warn).not.toHaveBeenCalled();
	});

	it('does not report a plain Text with a text', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Text text="hello" />);
		expect(warn).not.toHaveBeenCalled();
	});

	it('keeps truncate: the whole run is cut, not each piece', () => {
		const { container } = render(
			<Text text="Run " truncate maxWidth="2xs">
				<Text text="npm test" mono />
			</Text>,
		);
		const outer = container.querySelector('.truncate') as HTMLElement;
		expect(outer.classList.contains('truncate')).toBe(true);
		expect(outer.classList.contains('max-w-[160px]')).toBe(true);
		expect(outer.children[0].classList.contains('truncate')).toBe(false);
	});

	it('the tooltip of a cut run is the plain text content of the run', () => {
		scrollWidth = 400;
		clientWidth = 100;
		render(
			<Text text="Run " truncate>
				<Text text="npm test" mono />
				<Text text=" in the folder" />
			</Text>,
		);
		expect(screen.getByRole('tooltip').textContent).toBe('Run npm test in the folder');
	});

	it('no tooltip when the run fits', () => {
		scrollWidth = 100;
		clientWidth = 100;
		render(
			<Text text="Run " truncate>
				<Text text="npm test" mono />
			</Text>,
		);
		expect(screen.queryByRole('tooltip')).toBeNull();
	});

	it('measures again when only the children change', () => {
		scrollWidth = 100;
		clientWidth = 100;
		const { rerender } = render(
			<Text text="Run " truncate>
				<Text text="a" />
			</Text>,
		);
		expect(screen.queryByRole('tooltip')).toBeNull();
		scrollWidth = 300;
		rerender(
			<Text text="Run " truncate>
				<Text text="a much longer child" />
			</Text>,
		);
		expect(screen.getByRole('tooltip').textContent).toBe('Run a much longer child');
	});

	it('without children the output is unchanged: one span, only the text inside', () => {
		const { container } = render(<Text text="hello" />);
		expect(container.innerHTML).toBe('<span class="text-content">hello</span>');
	});
});
