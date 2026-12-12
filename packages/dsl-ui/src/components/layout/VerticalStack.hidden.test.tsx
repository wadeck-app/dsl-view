import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { VerticalStack } from './VerticalStack.js';

describe('VerticalStack hidden', () => {
	it('hides the stack and keeps its children mounted (a field that must keep its value and focus target)', () => {
		const { container } = render(<VerticalStack hidden><input aria-label="Name" defaultValue="kept" /></VerticalStack>);
		const root = container.firstElementChild as HTMLElement;
		expect(root).toHaveClass('hidden');
		expect(root).not.toHaveClass('flex');
		expect(screen.getByLabelText('Name', { selector: 'input' })).toHaveValue('kept');
	});

	it('is not announced while hidden', () => {
		render(<VerticalStack hidden ariaLabel="Group">x</VerticalStack>);
		expect(screen.queryByRole('group', { name: 'Group' })).toBeNull();
	});

	it('an inline (span) stack hides the same way', () => {
		const { container } = render(<VerticalStack as="span" hidden>x</VerticalStack>);
		const root = container.firstElementChild as HTMLElement;
		expect(root).toHaveClass('hidden');
		expect(root).not.toHaveClass('inline-flex');
	});

	it('without hidden the stack is shown', () => {
		const { container } = render(<VerticalStack>x</VerticalStack>);
		const root = container.firstElementChild as HTMLElement;
		expect(root).toHaveClass('flex', 'flex-col');
		expect(root).not.toHaveClass('hidden');
	});
});
