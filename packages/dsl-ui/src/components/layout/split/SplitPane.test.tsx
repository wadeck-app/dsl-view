import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { autoSplitWidth, clampSplitWidth, SPLIT_DEFAULT_WIDTH, SPLIT_DEFAULT_SHARE, SPLIT_MAX_WIDTH, SPLIT_MIN_WIDTH, SplitPane } from './SplitPane.js';

const KEY = 'test.splitPane.width';
const panes = { list: <div>first</div>, detail: <div>second</div> };

describe('SplitPane limits', () => {
	it('clamps the width', () => {
		expect(clampSplitWidth(10)).toBe(SPLIT_MIN_WIDTH);
		expect(clampSplitWidth(9999)).toBe(SPLIT_MAX_WIDTH);
		expect(clampSplitWidth(300.4)).toBe(300);
	});

	it('keeps the second pane at least 55 % of the container when the width is known, and follows maxShare', () => {
		expect(clampSplitWidth(900, 1200)).toBe(540);
		expect(clampSplitWidth(900, 1200, 0.3)).toBe(SPLIT_MIN_WIDTH + 120);
		expect(clampSplitWidth(900, 0)).toBe(SPLIT_MAX_WIDTH);
	});

	it('grows the automatic width with the container, between 300 and 640 px', () => {
		expect(SPLIT_DEFAULT_SHARE).toBe(0.22);
		expect(autoSplitWidth(1200)).toBe(300);
		expect(autoSplitWidth(1680)).toBe(370);
		expect(autoSplitWidth(2320)).toBe(510);
		expect(autoSplitWidth(9000)).toBe(SPLIT_MAX_WIDTH);
		expect(autoSplitWidth(0)).toBe(SPLIT_DEFAULT_WIDTH);
		expect(autoSplitWidth(2000, 0.3)).toBe(600);
	});
});

describe('SplitPane', () => {
	let restore: (() => void) | undefined;

	// The width jsdom reports for every element (it has no layout); a test changes it by calling the stub again.
	let stubbedWidth = 0;
	function stubContainerWidth(px: number): void {
		stubbedWidth = px;
		if (restore !== undefined) {
			return;
		}
		const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
		Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => stubbedWidth });
		restore = () => {
			if (original !== undefined) {
				Object.defineProperty(HTMLElement.prototype, 'clientWidth', original);
			} else {
				delete (HTMLElement.prototype as { clientWidth?: number }).clientWidth;
			}
		};
	}
	afterEach(() => {
		restore?.();
		restore = undefined;
		vi.restoreAllMocks();
		window.localStorage.clear();
	});

	it('resizes from the keyboard, keeps the width under the caller key, and exposes the separator', () => {
		const { unmount } = render(<SplitPane {...panes} detailOpen={false} storageKey={KEY} separatorLabel="Resize the first pane" />);
		const separator = screen.getByRole('separator', { name: 'Resize the first pane' });
		expect(separator).toHaveAttribute('aria-valuenow', String(SPLIT_DEFAULT_WIDTH));
		fireEvent.keyDown(separator, { key: 'ArrowRight' });
		expect(separator).toHaveAttribute('aria-valuenow', String(SPLIT_DEFAULT_WIDTH + 16));
		fireEvent.keyDown(separator, { key: 'End' });
		expect(separator).toHaveAttribute('aria-valuenow', String(SPLIT_MAX_WIDTH));
		fireEvent.keyDown(separator, { key: 'Home' });
		expect(window.localStorage.getItem(KEY)).toBe(String(SPLIT_MIN_WIDTH));
		unmount();
		render(<SplitPane {...panes} detailOpen={false} storageKey={KEY} />);
		expect(screen.getByRole('separator', { name: 'Resize the panes' })).toHaveAttribute('aria-valuenow', String(SPLIT_MIN_WIDTH));
	});

	it('does not share a width between two storage keys', () => {
		window.localStorage.setItem('other.key', '500');
		render(<SplitPane {...panes} detailOpen={false} storageKey={KEY} />);
		expect(screen.getByRole('separator')).toHaveAttribute('aria-valuenow', String(SPLIT_DEFAULT_WIDTH));
	});

	it('stacks below the breakpoint: the first pane hides when the detail is open', () => {
		const { container } = render(<SplitPane {...panes} detailOpen storageKey={KEY} />);
		expect(container.querySelector('[data-pane=list]')?.className).toContain('max-lg:hidden lg:flex');
		expect(container.querySelector('[data-pane=detail]')?.className).toContain('flex');
	});

	it('shows the first pane and hides the second below the breakpoint when nothing is open', () => {
		const { container } = render(<SplitPane {...panes} detailOpen={false} storageKey={KEY} />);
		expect(container.querySelector('[data-pane=detail]')?.className).toContain('max-lg:hidden lg:flex');
	});

	it('names the panes as regions only when labels are given', () => {
		const { rerender } = render(<SplitPane {...panes} detailOpen={false} storageKey={KEY} />);
		expect(screen.queryAllByRole('region')).toHaveLength(0);
		rerender(<SplitPane {...panes} detailOpen={false} storageKey={KEY} listLabel="Items" detailLabel="Item detail" />);
		expect(screen.getByRole('region', { name: 'Items' })).toHaveTextContent('first');
		expect(screen.getByRole('region', { name: 'Item detail' })).toHaveTextContent('second');
	});

	it('shows a saved 640 px as 540 px (45 %) on a 1200 px container, and merely opening does not rewrite the saved value', () => {
		window.localStorage.setItem(KEY, '640');
		stubContainerWidth(1200);
		const setItem = vi.spyOn(Storage.prototype, 'setItem');
		render(<SplitPane {...panes} detailOpen={false} storageKey={KEY} />);
		expect(screen.getByRole('separator')).toHaveAttribute('aria-valuenow', '540');
		expect(window.localStorage.getItem(KEY)).toBe('640');
		expect(setItem).not.toHaveBeenCalled();
	});

	it('uses maxShare for the display limit', () => {
		window.localStorage.setItem(KEY, '640');
		stubContainerWidth(1200);
		render(<SplitPane {...panes} detailOpen={false} storageKey={KEY} maxShare={0.3} />);
		expect(screen.getByRole('separator')).toHaveAttribute('aria-valuenow', '360');
	});

	it('starts a key step from the width that is shown, and that step is then the saved choice', () => {
		window.localStorage.setItem(KEY, '640');
		stubContainerWidth(1200);
		render(<SplitPane {...panes} detailOpen={false} storageKey={KEY} />);
		fireEvent.keyDown(screen.getByRole('separator'), { key: 'ArrowLeft' });
		expect(screen.getByRole('separator')).toHaveAttribute('aria-valuenow', '524');
		expect(window.localStorage.getItem(KEY)).toBe('524');
	});

	it('shows the automatic width (defaultShare of the container) until the user chooses, without saving it', () => {
		stubContainerWidth(2320);
		const { unmount } = render(<SplitPane {...panes} detailOpen={false} storageKey={KEY} />);
		expect(screen.getByRole('separator')).toHaveAttribute('aria-valuenow', '510');
		expect(window.localStorage.getItem(KEY)).toBeNull();
		unmount();
		render(<SplitPane {...panes} detailOpen={false} storageKey={KEY} defaultShare={0.3} />);
		expect(screen.getByRole('separator')).toHaveAttribute('aria-valuenow', '640');
		expect(window.localStorage.getItem(KEY)).toBeNull();
	});

	it('re-measures when the container is resized (ResizeObserver)', () => {
		let notify: (() => void) | undefined;
		vi.stubGlobal(
			'ResizeObserver',
			class {
				constructor(callback: () => void) {
					notify = callback;
				}
				observe(): void {}
				unobserve(): void {}
				disconnect(): void {}
			},
		);
		stubContainerWidth(1200);
		render(<SplitPane {...panes} detailOpen={false} storageKey={KEY} />);
		expect(screen.getByRole('separator')).toHaveAttribute('aria-valuenow', String(SPLIT_DEFAULT_WIDTH));
		stubContainerWidth(2320);
		act(() => notify?.());
		expect(screen.getByRole('separator')).toHaveAttribute('aria-valuenow', '510');
		vi.unstubAllGlobals();
	});

	it('follows the pointer while dragging but saves once, when the pointer is released', () => {
		stubContainerWidth(2000);
		const setItem = vi.spyOn(Storage.prototype, 'setItem');
		render(<SplitPane {...panes} detailOpen={false} storageKey={KEY} />);
		const separator = screen.getByRole('separator');
		separator.setPointerCapture = () => undefined;
		const start = Number(separator.getAttribute('aria-valuenow'));
		fireEvent.pointerDown(separator, { clientX: 400, pointerId: 1 });
		fireEvent.pointerMove(separator, { clientX: 430, pointerId: 1 });
		fireEvent.pointerMove(separator, { clientX: 460, pointerId: 1 });
		expect(separator).toHaveAttribute('aria-valuenow', String(start + 60));
		expect(setItem).not.toHaveBeenCalled();
		fireEvent.pointerUp(separator, { pointerId: 1 });
		expect(setItem).toHaveBeenCalledTimes(1);
		expect(window.localStorage.getItem(KEY)).toBe(String(start + 60));
		expect(separator).toHaveAttribute('aria-valuenow', String(start + 60));
	});

	it('warns once, with the key, when the width cannot be saved, and still resizes', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('quota');
		});
		render(<SplitPane {...panes} detailOpen={false} storageKey={KEY} />);
		fireEvent.keyDown(screen.getByRole('separator'), { key: 'ArrowRight' });
		expect(screen.getByRole('separator')).toHaveAttribute('aria-valuenow', String(SPLIT_DEFAULT_WIDTH + 16));
		expect(warn).toHaveBeenCalledTimes(1);
		expect(String(warn.mock.calls[0]?.[0])).toContain(KEY);
	});

	it('names the problem and keeps working for a missing storage key or an impossible share', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const setItem = vi.spyOn(Storage.prototype, 'setItem');
		render(<SplitPane {...panes} detailOpen={false} storageKey="" />);
		fireEvent.keyDown(screen.getByRole('separator'), { key: 'ArrowRight' });
		expect(screen.getByRole('separator')).toHaveAttribute('aria-valuenow', String(SPLIT_DEFAULT_WIDTH + 16));
		expect(setItem).not.toHaveBeenCalled();
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('needs a `storageKey`'));
		render(<SplitPane {...panes} detailOpen={false} storageKey={KEY} defaultShare={1.5} maxShare={0} />);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('`defaultShare` must be a number above 0 and at most 1'));
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('`maxShare`'));
	});
});
