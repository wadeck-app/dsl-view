import { render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HorizontalStack } from './stacks/HorizontalStack.js';
import { VerticalStack } from './stacks/VerticalStack.js';

afterEach(() => {
	vi.restoreAllMocks();
});

function spyWarn() {
	return vi.spyOn(console, 'warn').mockImplementation(() => undefined);
}

const STACKS = [
	['VerticalStack', VerticalStack],
	['HorizontalStack', HorizontalStack],
] as const;

describe.each(STACKS)('%s semantics', (name, Stack) => {
	const root = (container: HTMLElement) => container.firstElementChild as HTMLElement;

	it('without the new props it is the same bare div as before, no attribute added', () => {
		const warn = spyWarn();
		const { container } = render(<Stack>x</Stack>);
		expect(root(container).tagName).toBe('DIV');
		expect(Array.from(root(container).attributes).map(a => a.name)).toStrictEqual(['class']);
		expect(warn).not.toHaveBeenCalled();
	});

	describe('as', () => {
		it.each(['ul', 'ol', 'li', 'section', 'nav', 'header', 'div'] as const)('renders a %s', tag => {
			const { container } = render(<Stack as={tag} ariaLabel="Named">x</Stack>);
			expect(root(container).tagName).toBe(tag.toUpperCase());
		});

		it('a ul holds list items and is a list for assistive technology', () => {
			render(
				<Stack as="ul">
					<li>one</li>
					<li>two</li>
				</Stack>
			);
			expect(screen.getByRole('list')).toBeInTheDocument();
			expect(screen.getAllByRole('listitem')).toHaveLength(2);
		});

		it('an unknown element is reported with the allowed ones and a div is rendered, never a made-up tag', () => {
			const warn = spyWarn();
			const { container } = render(<Stack as={'script' as never}>x</Stack>);
			expect(root(container).tagName).toBe('DIV');
			expect(warn).toHaveBeenCalledTimes(1);
			const message = String(warn.mock.calls[0]![0]);
			expect(message).toContain(`[${name}] unknown as "script"`);
			expect(message).toContain('Allowed values: div, ul, li, section, nav, ol, span, header.');
		});

		it('keeps the layout classes whatever the element', () => {
			const { container } = render(<Stack as="ul">x</Stack>);
			expect(root(container)).toHaveClass('flex');
		});
	});

	describe('ariaLabel and role', () => {
		it('a labelled div is a named group', () => {
			render(<Stack ariaLabel="Filters">x</Stack>);
			expect(screen.getByRole('group', { name: 'Filters' })).toBeInTheDocument();
		});

		it('an explicit role wins over the default group', () => {
			render(<Stack ariaLabel="Tools" role="toolbar">x</Stack>);
			expect(screen.getByRole('toolbar', { name: 'Tools' })).toBeInTheDocument();
			expect(screen.queryByRole('group')).toBeNull();
		});

		it.each(['group', 'list', 'listitem', 'region', 'navigation', 'toolbar', 'status', 'note', 'img', 'tree', 'treeitem', 'listbox', 'option', 'tabpanel'] as const)('accepts the role %s without a report', role => {
			const warn = spyWarn();
			const { container } = render(<Stack role={role} ariaLabel="Named">x</Stack>);
			expect(root(container)).toHaveAttribute('role', role);
			expect(warn).not.toHaveBeenCalled();
		});

		it('an unknown role is reported with the allowed ones and not written', () => {
			const warn = spyWarn();
			const { container } = render(<Stack role={'button' as never}>x</Stack>);
			expect(root(container)).not.toHaveAttribute('role');
			expect(warn).toHaveBeenCalledTimes(1);
			const message = String(warn.mock.calls[0]![0]);
			expect(message).toContain(`[${name}] unknown role "button"`);
			expect(message).toContain('Allowed values: group, list, listitem, region, navigation, toolbar, status, note, img, tree, treeitem, listbox, option, tabpanel.');
		});

		it('a label that is not text is reported and ignored', () => {
			const warn = spyWarn();
			const { container } = render(<Stack ariaLabel={{ a: 1 } as never}>x</Stack>);
			expect(root(container)).not.toHaveAttribute('aria-label');
			expect(root(container)).not.toHaveAttribute('role');
			expect(String(warn.mock.calls[0]![0])).toContain(`[${name}] ariaLabel expects a text`);
		});

		it('an empty label is no label and says nothing', () => {
			const warn = spyWarn();
			const { container } = render(<Stack ariaLabel="">x</Stack>);
			expect(root(container)).not.toHaveAttribute('aria-label');
			expect(warn).not.toHaveBeenCalled();
		});
	});

	describe('a region needs a name', () => {
		it.each(['section', 'nav'] as const)('%s without ariaLabel is reported once', tag => {
			const warn = spyWarn();
			const { rerender } = render(<Stack as={tag}>x</Stack>);
			rerender(<Stack as={tag}>x</Stack>);
			expect(warn).toHaveBeenCalledTimes(1);
			const message = String(warn.mock.calls[0]![0]);
			expect(message).toContain(`[${name}] as "${tag}" needs an ariaLabel`);
		});

		it.each(['section', 'nav'] as const)('%s with ariaLabel says nothing and is named', tag => {
			const warn = spyWarn();
			const { container } = render(<Stack as={tag} ariaLabel="Main">x</Stack>);
			expect(root(container)).toHaveAttribute('aria-label', 'Main');
			expect(warn).not.toHaveBeenCalled();
		});

		it.each(['region', 'navigation', 'img', 'tree', 'listbox', 'tabpanel'] as const)('role %s without ariaLabel is reported too', role => {
			const warn = spyWarn();
			render(<Stack role={role}>x</Stack>);
			expect(String(warn.mock.calls[0]![0])).toContain(`[${name}] role "${role}" needs an ariaLabel`);
		});

		it('a ul or a div without a label is fine', () => {
			const warn = spyWarn();
			render(<Stack as="ul">x</Stack>);
			render(<Stack>x</Stack>);
			expect(warn).not.toHaveBeenCalled();
		});
	});

	describe('id and data attributes', () => {
		it('writes the id on the element', () => {
			const { container } = render(<Stack id="filters">x</Stack>);
			expect(root(container)).toHaveAttribute('id', 'filters');
		});

		it('writes data-* attributes on the root and nothing else that was spread in', () => {
			const props = { 'data-testid': 'box', 'data-kind': 'a', onClick: () => undefined, style: { color: 'red' } } as never;
			const { container } = render(<Stack {...(props as object)}>x</Stack>);
			expect(root(container)).toHaveAttribute('data-testid', 'box');
			expect(root(container)).toHaveAttribute('data-kind', 'a');
			expect(root(container)).not.toHaveAttribute('style');
		});
	});
});

describe('VerticalStack data attributes (as HorizontalStack)', () => {
	it('forwards data-* to the root', () => {
		render(<VerticalStack data-testid="v">x</VerticalStack>);
		expect(screen.getByTestId('v').tagName).toBe('DIV');
	});
});
