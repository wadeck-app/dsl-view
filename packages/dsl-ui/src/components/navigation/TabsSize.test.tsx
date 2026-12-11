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
