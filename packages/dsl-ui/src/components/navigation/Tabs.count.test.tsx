import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Tabs } from './Tabs.js';

function renderTabs() {
	return render(
		<Tabs
			ariaLabel="Inbox"
			tabs={[
				{ key: 'a', label: 'Needs you', count: 3, attention: true, children: <p>A</p> },
				{ key: 'b', label: 'Unseen', count: 0, children: <p>B</p> },
				{ key: 'c', label: 'All', children: <p>C</p> },
			]}
		/>,
	);
}

describe('Tabs count', () => {
	it('shows the count in the tab and reads it in the name of the tab', () => {
		renderTabs();
		expect(screen.getByRole('tab', { name: 'Needs you 3' })).toBeInTheDocument();
		expect(screen.getByRole('tab', { name: 'Unseen 0' })).toBeInTheDocument();
	});

	it('a tab without a count has the plain name', () => {
		renderTabs();
		expect(screen.getByRole('tab', { name: 'All' })).toBeInTheDocument();
	});

	it('attention turns the count into a solid danger badge, otherwise it stays subtle', () => {
		renderTabs();
		const urgent = screen.getByRole('tab', { name: 'Needs you 3' }).querySelector('[data-testid="tab-count"]');
		const calm = screen.getByRole('tab', { name: 'Unseen 0' }).querySelector('[data-testid="tab-count"]');
		expect(urgent).toHaveAttribute('data-attention', 'true');
		expect(calm).not.toHaveAttribute('data-attention');
	});
});
