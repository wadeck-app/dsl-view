import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './_Button.js';
import { ButtonContext } from './buttonContext.js';

describe('Button', () => {
	it('renders children', () => {
		render(<Button>Click me</Button>);
		expect(screen.getByRole('button', { name: 'Click me' })).toBeInTheDocument();
	});

	// A bare <button> in a form submits it, so every action button (Cancel, copy, tabs...) would save the form.
	// A wrapped label makes a row of buttons uneven (42px next to 26px).
	it('keeps its label on one line, except a stack button which arranges its own column', () => {
		const { rerender } = render(<Button>Flow definition</Button>);
		expect(screen.getByRole('button')).toHaveClass('whitespace-nowrap');

		rerender(<Button shape="stack">Flow definition</Button>);
		expect(screen.getByRole('button')).not.toHaveClass('whitespace-nowrap');
	});

	it('is a plain button by default, so it does not submit the form it sits in', () => {
		const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
		render(<form onSubmit={onSubmit}><Button>Cancel</Button></form>);
		expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
		fireEvent.click(screen.getByRole('button'));
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it('an explicit type="submit" is kept and does submit', () => {
		const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
		render(<form onSubmit={onSubmit}><Button type="submit">Save</Button></form>);
		fireEvent.click(screen.getByRole('button'));
		expect(onSubmit).toHaveBeenCalledTimes(1);
	});

	it('loading disables the button, shows the wait and swallows the click', async () => {
		const onClick = vi.fn();
		render(<Button loading onClick={onClick}>Go</Button>);
		const button = screen.getByRole('button', { name: 'Go' });
		expect(button).toBeDisabled();
		// The ring shows on the click render itself.
		await waitFor(() => expect(button.querySelector('[data-loading-ring]')).not.toBeNull());
		fireEvent.click(button);
		expect(onClick).not.toHaveBeenCalled();
	});

	it('a disabled button with a reason exposes the reason as a tooltip', () => {
		render(<Button disabled disabledReason="Nothing to save">Save</Button>);
		expect(screen.getByRole('tooltip')).toHaveTextContent('Nothing to save');
	});

	it('a reason without a disabled state adds no tooltip', () => {
		render(<Button disabledReason="Nothing to save">Save</Button>);
		expect(screen.queryByRole('tooltip')).toBeNull();
	});

	it('applies icon size classes', () => {
		render(<Button size="icon">X</Button>);
		expect(screen.getByRole('button')).toHaveClass('h-[calc(var(--leading-sm,1.25rem)+1rem)]', 'w-[calc(var(--leading-sm,1.25rem)+1rem)]', 'p-0');
	});

	it('applies icon-sm size classes', () => {
		render(<Button size="icon-sm">X</Button>);
		expect(screen.getByRole('button')).toHaveClass('h-[calc(var(--leading-xs,1rem)+0.625rem)]', 'w-[calc(var(--leading-xs,1rem)+0.625rem)]', 'p-0');
	});

	it('applies icon-xs size classes', () => {
		render(<Button size="icon-xs">X</Button>);
		expect(screen.getByRole('button')).toHaveClass('h-[calc(var(--leading-xs,1rem)+0.375rem)]', 'w-[calc(var(--leading-xs,1rem)+0.375rem)]', 'p-0');
	});

	it('applies link variant classes', () => {
		render(<Button variant="link">Go somewhere</Button>);
		const btn = screen.getByRole('button', { name: 'Go somewhere' });
		expect(btn).toHaveClass('px-0', 'py-0');
		expect(btn.className).toMatch(/text-primary/);
	});

	// Same bug class as the chip colour collision above, for size: ChipButton's own
	// py-0.5 text-xs must not collide with Button's default SIZE_CLASSES.md.
	it('does not apply SIZE_CLASSES for the chip variant', () => {
		render(
			<Button variant="chip" className="px-2.5 py-0.5 text-xs">
				Live
			</Button>,
		);
		const btn = screen.getByRole('button', { name: 'Live' });
		expect(btn.className).not.toMatch(/\bpy-2\b/);
		expect(btn.className).not.toMatch(/\btext-sm\b/);
	});

	it('explicit prop wins over context (variant=danger beats defaultVariant=ghost)', () => {
		render(
			<ButtonContext.Provider value={{ defaultVariant: 'ghost' }}>
				<Button variant="danger">Danger</Button>
			</ButtonContext.Provider>,
		);
		const btn = screen.getByRole('button', { name: 'Danger' });
		expect(btn.className).toMatch(/bg-danger/);
		expect(btn.className).not.toMatch(/(^|\s)text-muted\b/);
	});
});

// Reported from a real screen: "Run now", "View logs", "Edit" and "Delete" sat in one row
// at three different heights. Two of those three came from here - secondary and
// danger-outline add a 1px border while primary, danger, neutral, success and ghost do
// not, so at the same size a bordered variant is 2px taller than an unbordered one.
// Variants choose colour, never geometry.
describe('Button geometry is variant-independent', () => {
	const bordered = ['secondary', 'danger-outline'] as const;
	const unbordered = ['primary', 'danger', 'neutral', 'success', 'ghost'] as const;

	it.each([...bordered, ...unbordered])('%s reserves the same border width', variant => {
		const { container } = render(<Button variant={variant}>Label</Button>);

		const cls = (container.firstElementChild as HTMLElement).className;
		// Either a visible border or a transparent one, but always a border box of 1px, so
		// the outer height does not depend on which variant was picked.
		expect(cls).toMatch(/\bborder\b/);
	});

	it('gives every variant an identical class-level box at one size', () => {
		const boxOf = (variant: string) => {
			const { container } = render(<Button variant={variant as 'primary'} size="md">Label</Button>);
			const cls = (container.firstElementChild as HTMLElement).className;
			// Only the parts that affect height: padding, font size, border width.
			return cls.split(' ').filter(c => /^(px|py|text-(xs|sm|base)|border)$|^(px|py)-|^border$/.test(c)).sort().join(' ');
		};

		const boxes = new Set([...bordered, ...unbordered].map(boxOf));
		expect([...boxes]).toHaveLength(1);
	});
});

// A trailing icon button beside a form field has to be the same height as the field, or the
// pair reads as misaligned. The field controls are py-2 text-sm with a border, i.e. 38px,
// and the icon sizes were 36/28/20 - none of them matched, so a consumer bottom-aligned a
// 36px button against a 38px input and the top edges disagreed by 2px.
describe('icon-field size', () => {
	it('is offered as a size', () => {
		const { container } = render(<Button size="icon-field">x</Button>);

		expect((container.firstElementChild as HTMLElement).className).toContain('h-[calc(var(--leading-sm,1.25rem)+1.125rem)]');
	});

	it('is square, like the other icon sizes', () => {
		const { container } = render(<Button size="icon-field">x</Button>);

		const cls = (container.firstElementChild as HTMLElement).className;
		expect(cls).toContain('w-[calc(var(--leading-sm,1.25rem)+1.125rem)]');
	});

	// 2.375rem is 38px: py-2 (8+8) + text-sm line-height (20) + border (1+1).
	it('matches the height a Field* control renders at', () => {
		const { container } = render(<Button size="icon-field">x</Button>);

		expect((container.firstElementChild as HTMLElement).className).toContain('h-[calc(var(--leading-sm,1.25rem)+1.125rem)]');
	});
});

// The dark danger and success fills are light shades (#f87171, #4ade80): white ink on them is 2.77:1 and 1.74:1.
// `text-on-solid` is the token each theme resolves to a readable ink (theme.test.ts pins the ratio).
describe('Button ink on a solid accent fill', () => {
	it.each(['danger', 'success'] as const)('%s uses the on-solid token, not white', variant => {
		const { container } = render(<Button variant={variant}>Label</Button>);

		const classes = (container.firstElementChild as HTMLElement).className.split(' ');
		expect(classes).toContain('text-on-solid');
		expect(classes).not.toContain('text-white');
	});
});

// A filled button whose action is unavailable used to be the same accent at half opacity: on a dark panel that is another colour
// (a washed-out orange next to the live orange of a chip). It dims towards the muted tokens instead, whatever the accent.
describe('an unavailable filled button', () => {
	for (const variant of ['primary', 'danger', 'success'] as const) {
		it(`${variant} turns muted instead of fading its accent`, () => {
			render(<Button variant={variant} disabled>Save</Button>);
			const button = screen.getByRole('button', { name: 'Save' });
			expect(button).toHaveClass('disabled:bg-muted-bg', 'disabled:text-muted', 'disabled:hover:bg-muted-bg');
			expect(button).not.toHaveClass('disabled:opacity-50');
		});
	}

	it('the other variants keep fading (their colour is already neutral or an outline)', () => {
		for (const variant of ['secondary', 'danger-outline', 'neutral', 'ghost'] as const) {
			const { unmount } = render(<Button variant={variant} disabled>Save</Button>);
			expect(screen.getByRole('button', { name: 'Save' }), variant).toHaveClass('disabled:opacity-50');
			unmount();
		}
	});

	it('every variant still shows the not-allowed cursor', () => {
		for (const variant of ['primary', 'secondary', 'danger', 'success', 'ghost'] as const) {
			const { unmount } = render(<Button variant={variant} disabled>Save</Button>);
			expect(screen.getByRole('button', { name: 'Save' }), variant).toHaveClass('disabled:cursor-not-allowed');
			unmount();
		}
	});
});
