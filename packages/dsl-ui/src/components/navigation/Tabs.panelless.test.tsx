import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Tabs } from './Tabs.js';

// A strip that only selects: the host draws one shared panel (role=tabpanel, aria-labelledby) that Tabs does not render.
const bare = [
	{ key: 'one', label: 'One' },
	{ key: 'two', label: 'Two' },
];

describe('Tabs without panels', () => {
	it('renders the strip and no tabpanel', () => {
		render(<Tabs tabs={bare} />);
		expect(screen.getAllByRole('tab').map(tab => tab.textContent)).toEqual(['One', 'Two']);
		expect(screen.queryByRole('tabpanel')).toBeNull();
		expect(document.querySelector('[role="tabpanel"], [data-radix-tabs-content]')).toBeNull();
	});

	it('writes panelId as aria-controls on every tab', () => {
		render(<Tabs tabs={bare} panelId="shared-panel" />);
		for (const tab of screen.getAllByRole('tab')) {
			expect(tab).toHaveAttribute('aria-controls', 'shared-panel');
		}
	});

	it('writes no aria-controls without panelId (never a dangling id)', () => {
		render(<Tabs tabs={bare} />);
		for (const tab of screen.getAllByRole('tab')) {
			expect(tab).not.toHaveAttribute('aria-controls');
		}
	});

	it('still selects and reports the change', async () => {
		const onChange = vi.fn();
		const user = userEvent.setup();
		render(<Tabs tabs={bare} onChange={onChange} panelId="p" />);
		await user.click(screen.getByRole('tab', { name: 'Two' }));
		expect(onChange).toHaveBeenCalledWith('two');
		expect(screen.getByRole('tab', { name: 'Two' })).toHaveAttribute('aria-selected', 'true');
	});

	it('keeps the arrow keys working', async () => {
		const user = userEvent.setup();
		render(<Tabs tabs={bare} />);
		screen.getByRole('tab', { name: 'One' }).focus();
		await user.keyboard('{ArrowRight}');
		expect(screen.getByRole('tab', { name: 'Two' })).toHaveAttribute('aria-selected', 'true');
	});

	it('does not report a uniform strip', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Tabs tabs={bare} panelId="p" />);
		expect(warn).not.toHaveBeenCalled();
	});

	it('reports a panelId that is not a text and writes nothing', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Tabs tabs={bare} {...({ panelId: 5 } as object)} />);
		for (const tab of screen.getAllByRole('tab')) {
			expect(tab).not.toHaveAttribute('aria-controls');
		}
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('[Tabs] panelId expects a text'));
	});
});

describe('Tabs with panels keep their own link', () => {
	const withContent = [
		{ key: 'one', label: 'One', children: <p>One content</p> },
		{ key: 'two', label: 'Two', children: <p>Two content</p> },
	];

	it('ignores panelId and reports it: the panel the strip renders owns aria-controls', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Tabs tabs={withContent} panelId="shared-panel" />);
		const panel = screen.getByRole('tabpanel');
		expect(screen.getByRole('tab', { name: 'One' })).toHaveAttribute('aria-controls', panel.id);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('panelId is ignored while the tabs have children'));
	});
});

describe('Tabs mixing tabs with and without children', () => {
	const mixed = [
		{ key: 'one', label: 'One', children: <p>One content</p> },
		{ key: 'two', label: 'Two' },
	];

	it('reports it, naming the tabs without children', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Tabs tabs={mixed} />);
		expect(warn).toHaveBeenCalledWith(expect.stringMatching(/\[Tabs\] some tabs have children and some do not.*"two"/));
	});

	it('still renders: the panel of a tab with children, an empty panel for the other', async () => {
		vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const user = userEvent.setup();
		render(<Tabs tabs={mixed} />);
		expect(screen.getByRole('tabpanel')).toHaveTextContent('One content');
		await user.click(screen.getByRole('tab', { name: 'Two' }));
		expect(screen.getByRole('tab', { name: 'Two' })).toHaveAttribute('aria-selected', 'true');
		expect(screen.queryByText('One content')).toBeNull();
	});
});
