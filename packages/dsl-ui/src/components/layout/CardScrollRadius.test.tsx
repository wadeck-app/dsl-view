// A scroller inside a padded Card is not at the card's corner: inheriting the card radius pushed its thumb far from the ends (user, scrollbar radius page). Only `padding: none` keeps the radius.
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Card } from './Card.js';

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
