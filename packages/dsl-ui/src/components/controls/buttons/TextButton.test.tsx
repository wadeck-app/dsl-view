import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { TextButton } from './TextButton.js';

const noop = () => undefined;

function button(): HTMLButtonElement {
	return screen.getByRole('button') as HTMLButtonElement;
}

describe('TextButton', () => {
	it('is a button named by its text that calls onClick', () => {
		const onClick = vi.fn();
		render(<TextButton onClick={onClick}>Edit title</TextButton>);
		expect(screen.getByRole('button', { name: 'Edit title' })).toBe(button());
		expect(button()).toHaveAttribute('type', 'button');
		fireEvent.click(button());
		expect(onClick).toHaveBeenCalledTimes(1);
	});

	it('looks like the text around it: inherited font and colour, no padding, left aligned, wrapping, hidden border that shows on hover', () => {
		render(<TextButton onClick={noop}>Edit title</TextButton>);
		expect(button()).toHaveClass('text-inherit', '[font:inherit]', 'p-0', 'text-left', 'break-words', 'items-start', 'border', 'border-transparent', 'hover:border-border', 'rounded', 'focus-visible:ring-2', 'cursor-pointer');
	});

	it('centres the hover icon on the first line: its holder is one line high, whatever the font size', () => {
		render(<TextButton onClick={noop} hoverIcon="pencil">Edit title</TextButton>);
		expect(button().querySelector('[data-hover-icon]')).toHaveClass('h-[1lh]', 'items-center');
	});

	it('lets a multiline child wrap and is not built on the nowrap / sized button variants', () => {
		render(<TextButton onClick={noop}>A very long text that must wrap over several lines</TextButton>);
		expect(button()).not.toHaveClass('whitespace-nowrap');
		expect(button()).not.toHaveClass('justify-center');
		expect(button()).not.toHaveClass('px-4');
		expect(button()).not.toHaveAttribute('data-dsl-button');
	});

	it('writes no w-full by default and w-full with fullWidth, on the tooltip wrapper too', () => {
		const { rerender } = render(<TextButton onClick={noop}>Go</TextButton>);
		expect(button()).not.toHaveClass('w-full');
		rerender(<TextButton onClick={noop} fullWidth>Go</TextButton>);
		expect(button()).toHaveClass('w-full');
		rerender(<TextButton onClick={noop} fullWidth disabled disabledReason="Nope">Go</TextButton>);
		expect(button().parentElement).toHaveClass('w-full');
	});

	it('reports a fullWidth that is not a boolean', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<TextButton onClick={noop} fullWidth={'yes' as never}>Go</TextButton>);
		expect(button()).not.toHaveClass('w-full');
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('[TextButton] fullWidth expects true or false'));
	});

	describe('disabled', () => {
		it('is off, does not call onClick and describes the reason', () => {
			const onClick = vi.fn();
			render(<TextButton onClick={onClick} disabled disabledReason="Read only">Go</TextButton>);
			expect(button()).toBeDisabled();
			expect(button()).toHaveAccessibleDescription('Read only');
			fireEvent.click(button());
			expect(onClick).not.toHaveBeenCalled();
		});

		it('keeps the not-allowed cursor instead of the pointer', () => {
			render(<TextButton onClick={noop} disabled disabledReason="Read only">Go</TextButton>);
			expect(button()).toHaveClass('disabled:cursor-not-allowed');
		});

		it('reports a disabled button that gives no reason', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(<TextButton onClick={noop} disabled>Go</TextButton>);
			expect(warn).toHaveBeenCalledWith(expect.stringContaining('[TextButton] "Go" is off without a disabledReason'));
		});
	});

	describe('accessible name', () => {
		it('needs no ariaLabel for plain text or a number', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			const { rerender } = render(<TextButton onClick={noop}>Plain</TextButton>);
			rerender(<TextButton onClick={noop}>{42}</TextButton>);
			expect(warn).not.toHaveBeenCalled();
		});

		it('reports content that is not plain text without an ariaLabel', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(<TextButton onClick={noop}><b>Bold</b></TextButton>);
			expect(warn).toHaveBeenCalledWith(expect.stringContaining('[TextButton] content that is not plain text needs an ariaLabel'));
		});

		it('writes the ariaLabel as aria-label and does not report', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(<TextButton onClick={noop} ariaLabel="Edit the title"><b>Bold</b></TextButton>);
			expect(screen.getByRole('button', { name: 'Edit the title' })).toBe(button());
			expect(warn).not.toHaveBeenCalled();
		});

		it('reports an ariaLabel that is not a text and ignores it', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(<TextButton onClick={noop} ariaLabel={3 as never}>Go</TextButton>);
			expect(button()).not.toHaveAttribute('aria-label');
			expect(warn).toHaveBeenCalledWith(expect.stringContaining('[TextButton] ariaLabel expects a text'));
		});
	});

	describe('hoverIcon', () => {
		it('draws the icon after the children, hidden from assistive technology, invisible until hover or keyboard focus, still in the layout', () => {
			render(<TextButton onClick={noop} hoverIcon="chevron-down">Go</TextButton>);
			const icon = button().querySelector('svg') as SVGElement;
			expect(icon).not.toBeNull();
			const holder = icon.closest('[data-hover-icon]') as HTMLElement;
			expect(holder).toHaveAttribute('aria-hidden', 'true');
			expect(holder).toHaveClass('opacity-0', 'group-hover:opacity-100', 'group-focus-visible:opacity-100');
			expect(holder).not.toHaveClass('hidden');
			expect(button()).toHaveClass('group');
			expect(button().lastElementChild).toBe(holder);
			expect(screen.getByRole('button', { name: 'Go' })).toBe(button());
		});

		it('draws nothing without it', () => {
			render(<TextButton onClick={noop}>Go</TextButton>);
			expect(button().querySelector('svg')).toBeNull();
		});

		it('reports an unknown icon name', () => {
			const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
			render(<TextButton onClick={noop} hoverIcon="no-such-icon">Go</TextButton>);
			expect(error).toHaveBeenCalledWith(expect.stringContaining('[TextButton.hoverIcon]'));
		});
	});

	describe('extras shared with ChipButton', () => {
		it('writes ariaExpanded, ariaControls and popup', () => {
			render(<TextButton onClick={noop} ariaExpanded ariaControls="panel-1" popup="menu">Go</TextButton>);
			expect(button()).toHaveAttribute('aria-expanded', 'true');
			expect(button()).toHaveAttribute('aria-controls', 'panel-1');
			expect(button()).toHaveAttribute('aria-haspopup', 'menu');
		});

		it('writes aria-expanded="false" for false and nothing when left out', () => {
			const { rerender } = render(<TextButton onClick={noop} ariaExpanded={false}>Go</TextButton>);
			expect(button()).toHaveAttribute('aria-expanded', 'false');
			rerender(<TextButton onClick={noop}>Go</TextButton>);
			expect(button()).not.toHaveAttribute('aria-expanded');
			expect(button()).not.toHaveAttribute('aria-haspopup');
		});

		it('reports an ariaExpanded that is not a boolean, an ariaControls that is not a text and an unknown popup', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(<TextButton onClick={noop} ariaExpanded={'yes' as never} ariaControls={3 as never} popup={'true' as never}>Go</TextButton>);
			expect(button()).not.toHaveAttribute('aria-expanded');
			expect(button()).not.toHaveAttribute('aria-controls');
			expect(button()).not.toHaveAttribute('aria-haspopup');
			expect(warn).toHaveBeenCalledWith(expect.stringContaining('[TextButton] ariaExpanded expects true or false'));
			expect(warn).toHaveBeenCalledWith(expect.stringContaining('[TextButton] ariaControls expects a text'));
			expect(warn).toHaveBeenCalledWith(expect.stringMatching(/\[TextButton\] unknown popup "true"/));
		});

		it('fills an elementRef (object and callback) and reports one that is not a ref', () => {
			const ref = React.createRef<HTMLButtonElement>();
			const { unmount } = render(<TextButton onClick={noop} elementRef={ref}>Go</TextButton>);
			expect(ref.current).toBe(button());
			unmount();
			const seen: (HTMLButtonElement | null)[] = [];
			render(<TextButton onClick={noop} elementRef={(el: HTMLButtonElement | null) => { seen.push(el); }}>Go</TextButton>);
			expect(seen[0]).toBe(button());
		});

		it('reports an elementRef that is not a ref and still renders', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(<TextButton onClick={noop} elementRef={'x' as never}>Go</TextButton>);
			expect(button()).toBeInTheDocument();
			expect(warn).toHaveBeenCalledWith(expect.stringContaining('[TextButton] elementRef expects a callback or a ref object'));
		});

		it('writes data-* attributes and reports a bad key and a bad value', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(<TextButton onClick={noop} data={{ kind: 'title', 'Bad Key': 'x', list: [1] as never }}>Go</TextButton>);
			expect(button()).toHaveAttribute('data-kind', 'title');
			expect(warn).toHaveBeenCalledWith(expect.stringContaining('[TextButton] data key "Bad Key" cannot be an attribute name'));
			expect(warn).toHaveBeenCalledWith(expect.stringContaining('[TextButton] data "list" is a list'));
		});
	});
});
