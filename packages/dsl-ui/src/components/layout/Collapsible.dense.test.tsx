import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Collapsible } from './Collapsible.js';

describe('Collapsible bare', () => {
	it('is the row without padding, hover fill, rounding or weight: the text of the page around it', () => {
		render(<Collapsible title="Bash ls" bare>detail</Collapsible>);
		const trigger = screen.getByRole('button', { name: 'Bash ls' });
		expect(trigger).not.toHaveClass('py-2');
		expect(trigger).not.toHaveClass('px-3');
		expect(trigger).not.toHaveClass('font-medium');
		expect(trigger).not.toHaveClass('rounded');
		expect(trigger).not.toHaveClass('hover:bg-muted-bg');
		expect(trigger).toHaveClass('text-inherit');
	});

	it('still opens and closes, and keeps aria-expanded', () => {
		render(<Collapsible title="Bash ls" bare>detail</Collapsible>);
		const trigger = screen.getByRole('button', { name: 'Bash ls' });
		expect(trigger).toHaveAttribute('aria-expanded', 'false');
		fireEvent.click(trigger);
		expect(trigger).toHaveAttribute('aria-expanded', 'true');
		expect(screen.getByText('detail')).toBeInTheDocument();
	});

	it('without bare it keeps the padded row', () => {
		render(<Collapsible title="Bash ls">detail</Collapsible>);
		expect(screen.getByRole('button', { name: 'Bash ls' })).toHaveClass('py-2', 'px-3', 'font-medium');
	});

	it('bare also applies to a row with nothing to open', () => {
		const { container } = render(<Collapsible title="note" bare expandable={false}>x</Collapsible>);
		expect(container.querySelector('.py-2')).toBeNull();
	});
});

describe('Collapsible marker', () => {
	it('replaces the chevron with the node the page gives, drawn before the header', () => {
		render(<Collapsible title="Bash ls" marker={<span data-testid="mine">+</span>}>detail</Collapsible>);
		const trigger = screen.getByRole('button', { name: /Bash ls/ });
		expect(trigger.querySelector('svg')).toBeNull();
		expect(trigger.querySelector('[data-testid="mine"]')).not.toBeNull();
	});

	it('marker false draws no chevron and no room for one', () => {
		render(<Collapsible title="Bash ls" marker={false}>detail</Collapsible>);
		const trigger = screen.getByRole('button', { name: 'Bash ls' });
		expect(trigger.querySelector('svg')).toBeNull();
	});

	it('a row with nothing to open puts the marker in place of the spacer', () => {
		render(<Collapsible title="note" expandable={false} marker={<span data-testid="off">{'\u00b7'}</span>}>x</Collapsible>);
		expect(screen.getByTestId('off')).toBeInTheDocument();
		expect(document.querySelector('[data-collapsible-spacer]')).toBeNull();
	});

	it('without marker the chevron and the spacer are unchanged', () => {
		const { container } = render(<Collapsible title="a">x</Collapsible>);
		expect(container.querySelector('svg')).not.toBeNull();
		render(<Collapsible title="b" expandable={false}>x</Collapsible>);
		expect(document.querySelector('[data-collapsible-spacer]')).not.toBeNull();
	});
});
