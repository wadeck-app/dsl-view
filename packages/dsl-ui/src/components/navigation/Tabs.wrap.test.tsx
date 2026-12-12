import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Tabs } from './Tabs.js';

const tabs = [
	{ key: 'a', label: 'Needs you', children: <p>a</p> },
	{ key: 'b', label: 'Done', children: <p>b</p> },
];

describe('Tabs wrap', () => {
	it('lets the tabs move to a further line instead of scrolling sideways', () => {
		render(<Tabs tabs={tabs} ariaLabel="Inbox" wrap />);
		const strip = screen.getByRole('tablist', { name: 'Inbox' });
		expect(strip).toHaveClass('flex-wrap');
		expect(strip).not.toHaveClass('overflow-x-auto');
	});

	it('without wrap the strip scrolls sideways as before', () => {
		render(<Tabs tabs={tabs} ariaLabel="Inbox" />);
		const strip = screen.getByRole('tablist', { name: 'Inbox' });
		expect(strip).toHaveClass('overflow-x-auto');
		expect(strip).not.toHaveClass('flex-wrap');
	});

	it('works with fill', () => {
		render(<Tabs tabs={tabs} ariaLabel="Inbox" wrap fill />);
		expect(screen.getByRole('tablist', { name: 'Inbox' })).toHaveClass('flex-wrap', 'shrink-0');
	});
});
