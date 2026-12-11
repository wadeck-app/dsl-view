import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ScrollArea } from './ScrollArea.js';

describe('ScrollArea accessibility, data attributes and padding', () => {
	it('focusable makes the pane a keyboard tab stop and a named region', () => {
		render(<ScrollArea focusable ariaLabel="Panel body"><p>text</p></ScrollArea>);
		const pane = screen.getByRole('region', { name: 'Panel body' });
		expect(pane).toHaveAttribute('tabindex', '0');
	});

	it('is neither a tab stop nor a region by default', () => {
		const { container } = render(<ScrollArea><p>text</p></ScrollArea>);
		const pane = container.firstElementChild as HTMLElement;
		expect(pane).not.toHaveAttribute('tabindex');
		expect(pane).not.toHaveAttribute('role');
	});

	it('ariaLabel alone names a group without taking the focus', () => {
		render(<ScrollArea ariaLabel="Log"><p>text</p></ScrollArea>);
		expect(screen.getByRole('group', { name: 'Log' })).not.toHaveAttribute('tabindex');
	});

	it('focusable without a label is reported (a focus stop with no name)', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(<ScrollArea focusable><p>text</p></ScrollArea>);
		expect(warn.mock.calls.flat().join(' ')).toContain('ariaLabel');
	});

	it('forwards data attributes to the pane', () => {
		render(<ScrollArea data-testid="panel-body"><p>text</p></ScrollArea>);
		expect(screen.getByTestId('panel-body')).toBeInTheDocument();
	});

	it('padding draws the inner space of the pane, none by default', () => {
		const { container, rerender } = render(<ScrollArea padding="md"><p>text</p></ScrollArea>);
		expect(container.firstElementChild).toHaveClass('p-3');
		rerender(<ScrollArea><p>text</p></ScrollArea>);
		expect((container.firstElementChild as HTMLElement).className).not.toMatch(/\bp-\d/);
	});
});
