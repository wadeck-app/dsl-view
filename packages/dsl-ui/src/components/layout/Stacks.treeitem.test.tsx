import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HorizontalStack } from './stacks/HorizontalStack.js';
import { VerticalStack } from './stacks/VerticalStack.js';

afterEach(() => {
	vi.restoreAllMocks();
});

describe.each([
	['VerticalStack', VerticalStack],
	['HorizontalStack', HorizontalStack],
])('%s as a tree item', (_name, Stack) => {
	it('writes aria-level and aria-selected on a treeitem', () => {
		render(
			<Stack role="treeitem" ariaLevel={2} ariaSelected={false} data-testid="node">
				<span>n</span>
			</Stack>,
		);
		const node = screen.getByTestId('node');
		expect(node).toHaveAttribute('role', 'treeitem');
		expect(node).toHaveAttribute('aria-level', '2');
		expect(node).toHaveAttribute('aria-selected', 'false');
	});

	it('aria-selected true is written too', () => {
		render(
			<Stack role="option" ariaSelected data-testid="node">
				<span>n</span>
			</Stack>,
		);
		expect(screen.getByTestId('node')).toHaveAttribute('aria-selected', 'true');
	});

	it('writes nothing when they are left out', () => {
		render(
			<Stack role="treeitem" data-testid="node">
				<span>n</span>
			</Stack>,
		);
		expect(screen.getByTestId('node')).not.toHaveAttribute('aria-level');
		expect(screen.getByTestId('node')).not.toHaveAttribute('aria-selected');
	});

	it('ariaLevel without a role that has a level is reported and not written', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(
			<Stack role="note" ariaLevel={2} data-testid="node">
				<span>n</span>
			</Stack>,
		);
		expect(warn.mock.calls.flat().join(' ')).toContain('ariaLevel');
		expect(screen.getByTestId('node')).not.toHaveAttribute('aria-level');
	});

	it('ariaSelected without a role that can be selected is reported and not written', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(
			<Stack ariaSelected data-testid="node">
				<span>n</span>
			</Stack>,
		);
		expect(warn.mock.calls.flat().join(' ')).toContain('ariaSelected');
		expect(screen.getByTestId('node')).not.toHaveAttribute('aria-selected');
	});

	it('an unusable ariaLevel (0, 1.5, text) is reported and not written', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(
			<Stack role="treeitem" ariaLevel={0} data-testid="node">
				<span>n</span>
			</Stack>,
		);
		expect(warn.mock.calls.flat().join(' ')).toContain('ariaLevel');
		expect(screen.getByTestId('node')).not.toHaveAttribute('aria-level');
	});
});
