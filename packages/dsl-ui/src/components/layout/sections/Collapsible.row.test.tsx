import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Collapsible } from './Collapsible.js';

afterEach(() => {
	vi.restoreAllMocks();
});

describe('Collapsible wrap', () => {
	it('lets the parts of the header flow onto further lines on a narrow row', () => {
		render(<Collapsible header={<span>name</span>} wrap>detail</Collapsible>);
		const header = screen.getByText('name').parentElement;
		expect(header).toHaveClass('flex-wrap');
	});

	it('does the same on a row with nothing to open', () => {
		render(<Collapsible header={<span>name</span>} wrap expandable={false}>detail</Collapsible>);
		expect(screen.getByText('name').parentElement).toHaveClass('flex-wrap');
	});

	it('without wrap the header stays on one line', () => {
		render(<Collapsible header={<span>name</span>}>detail</Collapsible>);
		expect(screen.getByText('name').parentElement).not.toHaveClass('flex-wrap');
	});
});

describe('Collapsible trailing', () => {
	it('sits at the end of the toggle row, outside the toggle', () => {
		render(<Collapsible title="Bash ls" trailing={<span data-testid="when">12:03</span>}>detail</Collapsible>);
		const trigger = screen.getByRole('button', { name: 'Bash ls' });
		expect(screen.getByTestId('when')).toBeInTheDocument();
		expect(trigger.contains(screen.getByTestId('when'))).toBe(false);
		// The toggle and the trailing node are the two children of one row.
		expect(trigger.parentElement?.parentElement?.contains(screen.getByTestId('when'))).toBe(true);
	});

	it('stays visible when the body is closed and when it is open', () => {
		render(<Collapsible title="a" trailing={<span data-testid="when">t</span>} open>detail</Collapsible>);
		expect(screen.getByTestId('when')).toBeInTheDocument();
		expect(screen.getByText('detail')).toBeInTheDocument();
	});

	it('is drawn on a row with nothing to open too', () => {
		render(<Collapsible title="note" trailing={<span data-testid="when">t</span>} expandable={false}>x</Collapsible>);
		expect(screen.getByTestId('when')).toBeInTheDocument();
	});

	it('without trailing the toggle row has no extra wrapper', () => {
		render(<Collapsible title="a">x</Collapsible>);
		const trigger = screen.getByRole('button', { name: 'a' });
		expect(trigger.parentElement).toHaveClass('group');
	});
});

describe('Collapsible tooltip', () => {
	it('describes the whole toggle with the tooltip text', () => {
		render(<Collapsible title="Bash ls" tooltip="Run the listing">detail</Collapsible>);
		const trigger = screen.getByRole('button', { name: 'Bash ls' });
		const describedBy = trigger.getAttribute('aria-describedby');
		expect(describedBy).not.toBeNull();
		expect(document.getElementById(describedBy ?? '')).toHaveTextContent('Run the listing');
	});

	it('still opens and closes through the toggle', () => {
		render(<Collapsible title="Bash ls" tooltip="hint">detail</Collapsible>);
		const trigger = screen.getByRole('button', { name: 'Bash ls' });
		expect(trigger).toHaveAttribute('aria-expanded', 'false');
		fireEvent.click(trigger);
		expect(trigger).toHaveAttribute('aria-expanded', 'true');
	});

	it('on a row with nothing to open it is reported and not drawn', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Collapsible title="note" expandable={false} tooltip="hint">x</Collapsible>);
		expect(warn.mock.calls.flat().join(' ')).toContain('tooltip');
		expect(screen.queryByRole('tooltip')).toBeNull();
	});
});
