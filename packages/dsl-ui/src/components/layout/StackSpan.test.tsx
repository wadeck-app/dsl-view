import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HorizontalStack } from './stacks/HorizontalStack.js';
import { VerticalStack } from './stacks/VerticalStack.js';

// A stack inside a button or a paragraph must be a span: a div there is invalid HTML.
describe('stacks as a span', () => {
	it('HorizontalStack as span is an inline flex row inside a button, without a div', () => {
		const { container } = render(
			<button type="button">
				<HorizontalStack as="span" data-testid="row" gap="gap-1"><span>a</span><span>b</span></HorizontalStack>
			</button>,
		);
		const row = screen.getByTestId('row');
		expect(row.tagName).toBe('SPAN');
		expect(row).toHaveClass('inline-flex', 'gap-1');
		expect(row).not.toHaveClass('flex');
		expect(container.querySelector('button div')).toBeNull();
	});

	it('VerticalStack as span is an inline flex column', () => {
		render(<VerticalStack as="span" data-testid="col"><span>a</span></VerticalStack>);
		expect(screen.getByTestId('col').tagName).toBe('SPAN');
		expect(screen.getByTestId('col')).toHaveClass('inline-flex', 'flex-col');
	});

	it('a named span is a group, like a named div', () => {
		render(<HorizontalStack as="span" ariaLabel="Run status"><span>a</span></HorizontalStack>);
		expect(screen.getByRole('group', { name: 'Run status' }).tagName).toBe('SPAN');
	});

	it('the default element stays a div with the block flex', () => {
		render(<HorizontalStack data-testid="row"><span>a</span></HorizontalStack>);
		expect(screen.getByTestId('row').tagName).toBe('DIV');
		expect(screen.getByTestId('row')).toHaveClass('flex');
	});
});
