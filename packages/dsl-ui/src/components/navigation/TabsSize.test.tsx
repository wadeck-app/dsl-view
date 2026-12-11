import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Tabs } from './Tabs.js';

const tabs = [{ key: 'a', label: 'A', children: <p>panel a</p> }, { key: 'b', label: 'B', children: <p>panel b</p> }];

// A compact strip for a dense panel (a step detail): smaller tabs, a tighter strip and a panel that spaces its content less.
describe('Tabs size', () => {
	it('md is the default look', () => {
		render(<Tabs tabs={tabs} />);
		expect(screen.getByRole('tab', { name: 'A' })).toHaveClass('px-4', 'py-1.5', 'text-sm');
		expect(screen.getByRole('tablist')).toHaveClass('mb-5');
		expect(screen.getByRole('tabpanel')).toHaveClass('space-y-4');
	});

	it('sm is compact: smaller tabs, tighter strip, tighter panel', () => {
		render(<Tabs tabs={tabs} size="sm" />);
		expect(screen.getByRole('tab', { name: 'A' })).toHaveClass('px-2.5', 'py-1', 'text-xs');
		expect(screen.getByRole('tablist')).toHaveClass('mb-3');
		expect(screen.getByRole('tabpanel')).toHaveClass('space-y-2');
	});

	it('an unknown size is reported and the default look is kept', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(<Tabs tabs={tabs} size={'huge' as never} />);
		expect(screen.getByRole('tab', { name: 'A' })).toHaveClass('px-4');
		expect(warn.mock.calls.flat().join(' ')).toContain('size');
	});
});

// A fixed-height panel (fill) whose content must not touch the edges: the padding sits on the panel, so the strip stays pinned and only the panel scrolls.
describe('Tabs padding', () => {
	it.each([['sm', 'p-2'], ['md', 'p-3'], ['lg', 'p-4']] as const)('padding %s pads the panel itself', (padding, cls) => {
		render(<Tabs tabs={tabs} fill padding={padding} />);
		expect(screen.getByRole('tabpanel')).toHaveClass(cls, 'overflow-auto');
		expect(screen.getByRole('tablist').className).not.toMatch(/\bp-\d/);
	});

	it('has no padding by default', () => {
		render(<Tabs tabs={tabs} fill />);
		expect(screen.getByRole('tabpanel').className).not.toMatch(/\bp-\d/);
	});

	it('an unknown padding is reported and ignored', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(<Tabs tabs={tabs} padding={'huge' as never} />);
		expect(screen.getByRole('tabpanel').className).not.toMatch(/\bp-\d/);
		expect(warn.mock.calls.flat().join(' ')).toContain('padding');
	});
});
