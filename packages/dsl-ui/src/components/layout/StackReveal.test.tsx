import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { HorizontalStack } from './stacks/HorizontalStack.js';
import { VerticalStack } from './stacks/VerticalStack.js';

function root(container: HTMLElement): HTMLElement {
	return container.firstElementChild as HTMLElement;
}

describe('group and reveal on the stacks', () => {
	it('a group stack hides nothing itself and a reveal stack inside it starts transparent but stays focusable', () => {
		const { container } = render(
			<VerticalStack group>
				<HorizontalStack reveal><button type="button">Retry</button></HorizontalStack>
			</VerticalStack>,
		);
		expect(root(container)).toHaveClass('group');
		const revealed = root(container).firstElementChild as HTMLElement;
		expect(revealed).toHaveClass('opacity-0', 'group-hover:opacity-100', 'group-focus-within:opacity-100');
		expect(revealed.querySelector('button')).not.toBeNull();
	});

	it('VerticalStack and HorizontalStack both take them', () => {
		const vertical = render(<VerticalStack group reveal>x</VerticalStack>);
		expect(root(vertical.container)).toHaveClass('group', 'opacity-0');
		const horizontal = render(<HorizontalStack group reveal>x</HorizontalStack>);
		expect(root(horizontal.container)).toHaveClass('group', 'opacity-0');
	});

	it('without them there is no group class and no opacity', () => {
		const { container } = render(<HorizontalStack>x</HorizontalStack>);
		expect(root(container)).not.toHaveClass('group');
		expect(root(container).className).not.toContain('opacity');
	});
});
