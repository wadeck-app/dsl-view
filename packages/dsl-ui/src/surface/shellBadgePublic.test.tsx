// app-core draws a tab indicator with the same badge as the shell menu entries: the renderer has to be reachable from the package entry.
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ItemBadge, labelWithBadge, resolveShellBadge, shellBadgeCount } from '../index.js';

describe('ShellItem.badge renderer is public', () => {
	it('exports the component and its helpers from the package entry', () => {
		expect(typeof ItemBadge).toBe('function');
		expect(typeof resolveShellBadge).toBe('function');
		expect(typeof labelWithBadge).toBe('function');
		expect(typeof shellBadgeCount).toBe('function');
	});

	it('draws a toned count with the words a screen reader reads', () => {
		render(<ItemBadge item={{ id: 'jobs', label: 'Jobs', badge: { count: 3, tone: 'danger', label: '3 failures' } }} />);
		expect(screen.getByText(', 3 failures')).toBeInTheDocument();
		expect(document.querySelector('[data-menu-badge]')?.textContent).toBe('3');
	});
});
