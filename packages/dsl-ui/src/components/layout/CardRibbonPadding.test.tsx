import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Card } from './cards/Card.js';

// The 16px ribbon row takes the place of the top padding: a card with a ribbon is not taller than the same card without one (orch-owner).
// Classes, not a `pt-0` next to `p-4`: a module stylesheet loaded later that repeats `.p-4` would beat an earlier `.pt-0`.
const body = (container: HTMLElement) => container.querySelector('[data-testid="content"]')!.parentElement as HTMLElement;

describe('Card ribbon replaces the top padding of the first block', () => {
	it('without a ribbon the body keeps its full padding', () => {
		const { container } = render(
			<Card>
				<span data-testid="content" />
			</Card>
		);
		expect(body(container)).toHaveClass('p-4');
	});

	it.each([
		['sm', 'px-3', 'pb-3'],
		['md', 'px-4', 'pb-4'],
		['lg', 'px-6', 'pb-6'],
	] as const)('with a ribbon and padding %s the body has no top padding (%s %s)', (padding, x, bottom) => {
		const { container } = render(
			<Card padding={padding} ribbonLabel="Scheduled">
				<span data-testid="content" />
			</Card>
		);
		const classes = body(container).className.split(/\s+/);
		expect(classes).toContain(x);
		expect(classes).toContain(bottom);
		expect(classes.filter(token => /^p-\d/.test(token))).toEqual([]);
	});

	it('with a header the header is the first block and loses the top padding, the body keeps its own', () => {
		const { container } = render(
			<Card ribbonLabel="Scheduled" header={<span data-testid="head" />}>
				<span data-testid="content" />
			</Card>
		);
		const head = container.querySelector('[data-testid="head"]')!.parentElement as HTMLElement;
		expect(head.className.split(/\s+/)).toContain('pb-4');
		expect(head.className.split(/\s+/).filter(token => /^p-\d/.test(token))).toEqual([]);
		expect(body(container)).toHaveClass('p-4');
	});

	it('padding none stays edge to edge with a ribbon', () => {
		const { container } = render(
			<Card padding="none" ribbonLabel="Scheduled">
				<span data-testid="content" />
			</Card>
		);
		expect(body(container).className).not.toMatch(/\bp[xtb]?-\d/);
	});
});
