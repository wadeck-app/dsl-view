// The floating variant of BulkActionsToolbar: a portaled pill, shown from `minSelected` items, that publishes its height on the document
// root (`reserveVariable`) so another pane can lift its content above it. The inline behaviour (floating false) is covered by BulkActionsToolbar.test.tsx.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Button } from '../controls/buttons/_Button.js';
import { BulkActionsToolbar } from './BulkActionsToolbar.js';

const VARIABLE = '--bulk-bar-reserve';
const reserved = (name = VARIABLE) => document.documentElement.style.getPropertyValue(name);

function stubResizeObserver() {
	const state = { callback: (() => {}) as () => void, disconnect: vi.fn() };
	vi.stubGlobal(
		'ResizeObserver',
		class {
			constructor(callback: () => void) {
				state.callback = callback;
			}
			observe(): void {}
			disconnect(): void {
				state.disconnect();
			}
		}
	);
	return { fire: () => state.callback(), disconnect: state.disconnect };
}

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	document.documentElement.style.removeProperty(VARIABLE);
});

describe('BulkActionsToolbar floating: visibility', () => {
	it('renders nothing below minSelected (default 1), and the pill from it', () => {
		const view = render(<BulkActionsToolbar floating selectedCount={0} onClearSelection={vi.fn()} />);
		expect(screen.queryByTestId('bulk-actions-toolbar')).toBeNull();
		view.rerender(<BulkActionsToolbar floating selectedCount={1} onClearSelection={vi.fn()} />);
		expect(screen.getByTestId('bulk-actions-toolbar')).toBeInTheDocument();
	});

	it('waits for minSelected items', () => {
		const view = render(<BulkActionsToolbar floating minSelected={2} selectedCount={1} onClearSelection={vi.fn()} />);
		expect(screen.queryByTestId('bulk-actions-toolbar')).toBeNull();
		view.rerender(<BulkActionsToolbar floating minSelected={2} selectedCount={2} onClearSelection={vi.fn()} />);
		expect(screen.getByTestId('bulk-actions-toolbar')).toBeInTheDocument();
	});

	it('is portaled to the body, outside the container of the caller', () => {
		const { container } = render(<BulkActionsToolbar floating selectedCount={3} onClearSelection={vi.fn()} />);
		const pill = screen.getByTestId('bulk-actions-toolbar');
		expect(container.contains(pill)).toBe(false);
		expect(document.body.contains(pill)).toBe(true);
	});

	it('floats at the bottom, above the list footer and below the dialogs (z-40), and lifts above the A/B dock offset', () => {
		render(<BulkActionsToolbar floating selectedCount={3} onClearSelection={vi.fn()} />);
		const frame = screen.getByTestId('bulk-actions-toolbar').parentElement as HTMLElement;
		expect(frame).toHaveClass('fixed', 'z-40', 'pointer-events-none');
		expect(frame.className).toContain('var(--floating-bottom-offset,0px)');
		expect(screen.getByTestId('bulk-actions-toolbar')).toHaveClass('pointer-events-auto');
	});

	it('insets the frame from the start by insetStart rem (default 0)', () => {
		const view = render(<BulkActionsToolbar floating selectedCount={3} onClearSelection={vi.fn()} />);
		expect((screen.getByTestId('bulk-actions-toolbar').parentElement as HTMLElement).style.left).toBe('0rem');
		view.rerender(<BulkActionsToolbar floating insetStart={14} selectedCount={3} onClearSelection={vi.fn()} />);
		expect((screen.getByTestId('bulk-actions-toolbar').parentElement as HTMLElement).style.left).toBe('14rem');
	});
});

describe('BulkActionsToolbar floating: content', () => {
	it('shows "N selected" as a polite status, and a clear icon button named "Clear selection"', () => {
		const onClear = vi.fn();
		render(<BulkActionsToolbar floating selectedCount={4} onClearSelection={onClear} />);
		const status = screen.getByRole('status');
		expect(status).toHaveTextContent('4 selected');
		const clear = screen.getByRole('button', { name: 'Clear selection' });
		fireEvent.click(clear);
		expect(onClear).toHaveBeenCalledTimes(1);
		expect(clear).not.toHaveTextContent('Clear');
	});

	it('does not touch the status node when only an unrelated prop changes (no re-announcement)', () => {
		const view = render(<BulkActionsToolbar floating selectedCount={4} onClearSelection={vi.fn()} />);
		const status = screen.getByRole('status');
		const before = status.textContent;
		view.rerender(<BulkActionsToolbar floating selectedCount={4} insetStart={3} onClearSelection={vi.fn()} />);
		expect(screen.getByRole('status')).toBe(status);
		expect(status.textContent).toBe(before);
	});

	it('renders the action children and a disabled action keeps its reason as a tooltip', async () => {
		render(
			<BulkActionsToolbar floating selectedCount={2} onClearSelection={vi.fn()}>
				<Button variant="primary">Archive</Button>
				<Button variant="ghost" disabled disabledReason="Needs an admin">Delete</Button>
			</BulkActionsToolbar>
		);
		expect(screen.getByRole('button', { name: 'Archive' })).toBeInTheDocument();
		const delButton = screen.getByRole('button', { name: 'Delete' });
		expect(delButton).toBeDisabled();
		const user = (await import('@testing-library/user-event')).default.setup();
		await user.hover(delButton.parentElement ?? delButton);
		expect(await screen.findByText('Needs an admin')).toBeInTheDocument();
	});
});

describe('BulkActionsToolbar floating: keyboard', () => {
	it('clears the selection on Escape while the focus is inside the pill', () => {
		const onClear = vi.fn();
		render(
			<BulkActionsToolbar floating selectedCount={2} onClearSelection={onClear}>
				<Button>Archive</Button>
			</BulkActionsToolbar>
		);
		const archive = screen.getByRole('button', { name: 'Archive' });
		archive.focus();
		fireEvent.keyDown(archive, { key: 'Escape' });
		expect(onClear).toHaveBeenCalledTimes(1);
	});

	it('ignores Escape pressed outside the pill and other keys inside it', () => {
		const onClear = vi.fn();
		render(<BulkActionsToolbar floating selectedCount={2} onClearSelection={onClear} />);
		fireEvent.keyDown(document.body, { key: 'Escape' });
		fireEvent.keyDown(screen.getByRole('button', { name: 'Clear selection' }), { key: 'Enter' });
		expect(onClear).not.toHaveBeenCalled();
	});
});

describe('BulkActionsToolbar floating: reserveVariable', () => {
	it('publishes its height in px on the document root and follows its size', () => {
		const observer = stubResizeObserver();
		let height = 44.2;
		vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
			return { height: this.dataset['testid'] === 'bulk-actions-toolbar' ? height : 0 } as DOMRect;
		});
		render(<BulkActionsToolbar floating reserveVariable={VARIABLE} selectedCount={2} onClearSelection={vi.fn()} />);
		expect(reserved()).toBe('45px');
		height = 60;
		act(() => observer.fire());
		expect(reserved()).toBe('60px');
	});

	it('removes the variable when the pill hides (below minSelected) and when it unmounts', () => {
		vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ height: 40 } as DOMRect);
		const view = render(<BulkActionsToolbar floating minSelected={2} reserveVariable={VARIABLE} selectedCount={2} onClearSelection={vi.fn()} />);
		expect(reserved()).toBe('40px');
		view.rerender(<BulkActionsToolbar floating minSelected={2} reserveVariable={VARIABLE} selectedCount={1} onClearSelection={vi.fn()} />);
		expect(reserved()).toBe('');
		view.rerender(<BulkActionsToolbar floating minSelected={2} reserveVariable={VARIABLE} selectedCount={3} onClearSelection={vi.fn()} />);
		expect(reserved()).toBe('40px');
		view.unmount();
		expect(reserved()).toBe('');
	});

	it('disconnects the observer when it goes away', () => {
		const observer = stubResizeObserver();
		vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ height: 40 } as DOMRect);
		const view = render(<BulkActionsToolbar floating reserveVariable={VARIABLE} selectedCount={2} onClearSelection={vi.fn()} />);
		view.unmount();
		expect(observer.disconnect).toHaveBeenCalled();
	});

	it('measures once, without error, where ResizeObserver does not exist', () => {
		vi.stubGlobal('ResizeObserver', undefined);
		vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ height: 36 } as DOMRect);
		render(<BulkActionsToolbar floating reserveVariable={VARIABLE} selectedCount={2} onClearSelection={vi.fn()} />);
		expect(reserved()).toBe('36px');
	});

	it('reports a name that does not start with "--" and sets nothing', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ height: 40 } as DOMRect);
		render(<BulkActionsToolbar floating reserveVariable="bulk-bar-bad-name" selectedCount={2} onClearSelection={vi.fn()} />);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('reserveVariable'));
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('bulk-bar-bad-name'));
		expect(reserved('bulk-bar-bad-name')).toBe('');
		expect(reserved()).toBe('');
	});

	it('reports reserveVariable given without floating (it has no effect there) and sets nothing', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(<BulkActionsToolbar reserveVariable="--bulk-inline-unused" selectedCount={2} onClearSelection={vi.fn()} />);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('floating'));
		expect(reserved('--bulk-inline-unused')).toBe('');
	});
});

describe('BulkActionsToolbar without floating: unchanged', () => {
	it('stays inline (not portaled, not fixed) and ignores minSelected', () => {
		const { container } = render(<BulkActionsToolbar minSelected={5} selectedCount={1} onClearSelection={vi.fn()} />);
		const bar = screen.getByTestId('bulk-actions-toolbar');
		expect(container.contains(bar)).toBe(true);
		expect(bar).not.toHaveAttribute('aria-hidden');
		expect(bar.className).not.toContain('fixed');
		expect(screen.getByText('1 item selected')).toBeInTheDocument();
	});
});
