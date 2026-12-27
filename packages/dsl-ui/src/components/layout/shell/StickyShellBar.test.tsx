import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Card } from '../cards/Card.js';
import { SplitLayout } from '../split/SplitLayout.js';
import { VerticalStack } from '../stacks/VerticalStack.js';

/*
 * `sticky` sticks the element under the app shell bar (the `shell-bar` spacing of the preset, `var(--app-shell-bar-height, 0px)`),
 * never a pixel number, with a z-index below the overlays (z-50) and the bar itself (z-30).
 */

describe('Card sticky', () => {
	it('is not sticky by default', () => {
		const { container } = render(<Card>x</Card>);
		expect(container.firstElementChild!.className).not.toContain('sticky');
	});

	it('sticks under the shell bar, below overlays', () => {
		const { container } = render(<Card sticky>x</Card>);
		const card = container.firstElementChild!;
		expect(card).toHaveClass('sticky', 'top-shell-stack', 'z-10');
		expect(card.className).not.toMatch(/z-(20|30|40|50)/);
	});

	it('only the boolean true counts; another value is ignored and reported', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { container } = render(<Card sticky={'yes' as never}>x</Card>);
		expect(container.firstElementChild!.className).not.toContain('sticky');
		expect(warn.mock.calls.flat().join(' ')).toMatch(/Card.*sticky/);
	});
});

describe('VerticalStack sticky', () => {
	it('is not sticky by default', () => {
		render(<VerticalStack data-testid="s"><span>a</span></VerticalStack>);
		expect(screen.getByTestId('s').className).not.toContain('sticky');
	});

	it('sticks under the shell bar, below overlays', () => {
		render(<VerticalStack sticky data-testid="s"><span>a</span></VerticalStack>);
		const stack = screen.getByTestId('s');
		expect(stack).toHaveClass('sticky', 'top-shell-stack', 'z-10');
		expect(stack.className).not.toMatch(/z-(20|30|40|50)/);
	});

	it('only the boolean true counts; another value is ignored and reported', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<VerticalStack sticky={'yes' as never} data-testid="s"><span>a</span></VerticalStack>);
		expect(screen.getByTestId('s').className).not.toContain('sticky');
		expect(warn.mock.calls.flat().join(' ')).toMatch(/VerticalStack.*sticky/);
	});
});

describe('SplitLayout stickyTop shell-bar', () => {
	it('keeps the side column under the shell bar from lg up', () => {
		render(<SplitLayout main="m" side="s" stickyTop="shell-bar" />);
		const side = screen.getByTestId('split-layout-side');
		expect(side).toHaveClass('lg:sticky', 'lg:top-shell-stack', 'lg:self-start');
		expect(side.className).not.toContain('lg:top-4');
	});

	it('default is unchanged (top-4)', () => {
		render(<SplitLayout main="m" side="s" />);
		expect(screen.getByTestId('split-layout-side')).toHaveClass('lg:sticky', 'lg:top-4');
	});

	it('sticky false turns it off even with shell-bar', () => {
		render(<SplitLayout main="m" side="s" sticky={false} stickyTop="shell-bar" />);
		expect(screen.getByTestId('split-layout-side').className).not.toContain('sticky');
	});
});
