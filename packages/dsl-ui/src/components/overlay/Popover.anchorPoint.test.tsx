import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '../dev/reportOnce.js';
import { Popover } from './Popover.js';

/* A panel anchored at a point of the page (a click on a row, a context position) instead of at a trigger: it has no trigger of its own. */
describe('Popover anchored at a point', () => {
	it('opens its panel at the point with no trigger, as a named dialog', async () => {
		render(
			<Popover anchorPoint={{ x: 120, y: 80 }} open onOpenChange={vi.fn()} ariaLabel="Key shortcuts">
				<p>Panel content</p>
			</Popover>,
		);
		expect(await screen.findByRole('dialog', { name: 'Key shortcuts' })).toHaveTextContent('Panel content');
	});

	it('asks to close on Escape, as a popover with a trigger does', async () => {
		const onOpenChange = vi.fn();
		render(
			<Popover anchorPoint={{ x: 10, y: 10 }} open onOpenChange={onOpenChange} ariaLabel="Key shortcuts">
				<button>Inside</button>
			</Popover>,
		);
		const panel = await screen.findByRole('dialog');
		fireEvent.keyDown(panel, { key: 'Escape' });
		await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
	});

	it('shows nothing while closed', () => {
		render(
			<Popover anchorPoint={{ x: 10, y: 10 }} open={false} ariaLabel="Key shortcuts">
				<p>Panel content</p>
			</Popover>,
		);
		expect(screen.queryByRole('dialog')).toBeNull();
	});

	it('reports a point panel that is not controlled: nobody could open it', () => {
		resetReportedMessages();
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(
			<Popover anchorPoint={{ x: 1, y: 1 }} ariaLabel="Key shortcuts">
				<p>x</p>
			</Popover>,
		);
		const messages = [...error.mock.calls, ...warn.mock.calls].map(call => String(call[0]));
		error.mockRestore();
		warn.mockRestore();
		expect(messages.some(message => message.includes('anchorPoint') && message.includes('open'))).toBe(true);
	});

	it('reports a point with a trigger too: it would have two anchors', () => {
		resetReportedMessages();
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(
			<Popover anchorPoint={{ x: 1, y: 1 }} open={false} trigger={<button>Open</button>} ariaLabel="Key shortcuts">
				<p>x</p>
			</Popover>,
		);
		const messages = [...error.mock.calls, ...warn.mock.calls].map(call => String(call[0]));
		error.mockRestore();
		warn.mockRestore();
		expect(messages.some(message => message.includes('anchorPoint') && message.includes('trigger'))).toBe(true);
	});
});
