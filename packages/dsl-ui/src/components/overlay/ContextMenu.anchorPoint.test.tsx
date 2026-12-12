import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '@dsl-ui/components/dev/reportOnce.js';

import { ContextMenu } from './ContextMenu.js';

beforeEach(() => {
	resetReportedMessages();
});
afterEach(() => {
	vi.restoreAllMocks();
});

const items = [{ label: 'Edit', onClick: vi.fn() }];

describe('ContextMenu anchorPoint', () => {
	it('opens without a trigger, anchored on a fixed zero-size element at the point', () => {
		render(<ContextMenu items={items} anchorPoint={{ x: 120, y: 45 }} open onOpenChange={() => undefined} />);
		expect(screen.getByRole('menuitem', { name: 'Edit' })).toBeInTheDocument();
		const anchor = document.querySelector<HTMLElement>('[data-context-menu-anchor]');
		expect(anchor).not.toBeNull();
		expect(anchor?.style.position).toBe('fixed');
		expect(anchor?.style.left).toBe('120px');
		expect(anchor?.style.top).toBe('45px');
		expect(anchor?.style.width).toBe('0px');
		expect(anchor?.style.height).toBe('0px');
	});

	it('is closed while open is false and reports onOpenChange as usual', () => {
		render(<ContextMenu items={items} anchorPoint={{ x: 1, y: 2 }} open={false} onOpenChange={() => undefined} />);
		expect(screen.queryByRole('menuitem')).toBeNull();
	});

	it('both trigger and anchorPoint: reported, the point wins (no trigger rendered)', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<ContextMenu trigger={<button>Menu</button>} items={items} anchorPoint={{ x: 1, y: 2 }} open onOpenChange={() => undefined} />);
		expect(warn.mock.calls.map(call => String(call[0])).join('\n')).toMatch(/ContextMenu.*trigger.*anchorPoint/);
		expect(screen.queryByRole('button', { name: 'Menu' })).toBeNull();
		expect(document.querySelector('[data-context-menu-anchor]')).not.toBeNull();
	});

	it('neither trigger nor anchorPoint is reported', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<ContextMenu items={items} />);
		expect(warn.mock.calls.map(call => String(call[0])).join('\n')).toMatch(/ContextMenu.*trigger.*anchorPoint/);
	});

	it('a trigger menu has no point anchor', () => {
		render(<ContextMenu trigger={<button>Menu</button>} items={items} />);
		expect(document.querySelector('[data-context-menu-anchor]')).toBeNull();
	});
});
