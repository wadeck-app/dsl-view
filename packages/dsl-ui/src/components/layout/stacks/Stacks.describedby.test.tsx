import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Tooltip } from '@dsl-ui/components/overlay/Tooltip.js';
import { HorizontalStack } from './HorizontalStack.js';
import { VerticalStack } from './VerticalStack.js';

describe('a Tooltip around a stack', () => {
	it.each([
		['HorizontalStack', (testId: string) => <HorizontalStack data-testid={testId}><span>a</span></HorizontalStack>],
		['VerticalStack', (testId: string) => <VerticalStack data-testid={testId}><span>a</span></VerticalStack>],
	])('%s carries the aria-describedby the Tooltip gives it, so the row is described by the card', (_name, make) => {
		render(<Tooltip content="Full detail of the row" fill>{make('row')}</Tooltip>);
		const row = screen.getByTestId('row');
		const id = row.getAttribute('aria-describedby');
		expect(id).toBeTruthy();
		expect(document.getElementById(id as string)).toHaveTextContent('Full detail of the row');
	});

	it('without a Tooltip there is no aria-describedby', () => {
		render(<HorizontalStack data-testid="row"><span>a</span></HorizontalStack>);
		expect(screen.getByTestId('row')).not.toHaveAttribute('aria-describedby');
	});

	it('a page can write its own aria-describedby (a text id)', () => {
		render(<VerticalStack aria-describedby="hint" data-testid="col"><span>a</span></VerticalStack>);
		expect(screen.getByTestId('col')).toHaveAttribute('aria-describedby', 'hint');
	});
});
