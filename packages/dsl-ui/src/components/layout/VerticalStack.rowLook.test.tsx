import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { VerticalStack } from './VerticalStack.js';

function root(container: HTMLElement): HTMLElement {
	return container.firstElementChild as HTMLElement;
}

describe('VerticalStack as a row of a list', () => {
	it('tint danger and warning colour the background', () => {
		const danger = render(<VerticalStack as="li" tint="danger">x</VerticalStack>);
		expect(root(danger.container)).toHaveClass('bg-danger-bg');
		const warning = render(<VerticalStack as="li" tint="warning">x</VerticalStack>);
		expect(root(warning.container)).toHaveClass('bg-warning-bg');
	});

	it('without tint there is no background', () => {
		const { container } = render(<VerticalStack as="li">x</VerticalStack>);
		expect(root(container).className).not.toContain('bg-');
	});

	it('an unknown tint is reported and ignored', () => {
		const error = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { container } = render(<VerticalStack as="li" tint={'pink' as never}>x</VerticalStack>);
		expect(root(container).className).not.toContain('bg-');
		expect(error).toHaveBeenCalledWith(expect.stringContaining('[VerticalStack] unknown tint "pink"'));
		error.mockRestore();
	});

	it('anchor keeps the row clear of the shell bar and its sub-bar when scrolled to', () => {
		const { container } = render(<VerticalStack as="li" anchor>x</VerticalStack>);
		expect(root(container)).toHaveClass('scroll-mt-shell-stack');
	});

	it('without anchor there is no scroll margin', () => {
		const { container } = render(<VerticalStack as="li">x</VerticalStack>);
		expect(root(container)).not.toHaveClass('scroll-mt-shell-stack');
	});
});
