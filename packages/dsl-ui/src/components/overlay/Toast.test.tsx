import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider, useToast } from './Toast.js';

/*
 * Toast is built on @radix-ui/react-toast. What the tests pin is what a user (or a screen reader) gets:
 * - each toast is a listitem of the labelled "Notifications" region, newest LAST in the DOM (the viewport is flex-col-reverse, so it shows on top);
 * - Radix announces each toast through a hidden role=status element that lives about a second: assertive for an error, polite for the others;
 * - the message text appears twice while the announcer lives (toast + announcer), so queries go through the listitem, never getByText on the whole screen.
 */

function Trigger() {
	const toast = useToast();
	return (
		<>
			<button onClick={() => toast.success('Saved')}>ok</button>
			<button onClick={() => toast.info('FYI')}>info</button>
			<button onClick={() => toast.error('Daemon is not running')}>fail</button>
		</>
	);
}

function setup() {
	return render(
		<ToastProvider>
			<Trigger />
		</ToastProvider>
	);
}

// The toast elements themselves, oldest first (DOM order).
const toastItems = () => screen.queryAllByRole('listitem');
const toastTexts = () => toastItems().map(el => el.textContent ?? '');
// The hidden announcers Radix mounts for a toast, by politeness.
const announcements = (politeness: 'assertive' | 'polite') =>
	Array.from(document.querySelectorAll(`[role="status"][aria-live="${politeness}"]`)).map(el => el.textContent ?? '');

async function flushAnnouncer() {
	// Radix writes the announcer text on the next animation frame.
	await act(async () => {
		await vi.advanceTimersByTimeAsync(100);
	});
}

describe('ToastProvider', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	it('success and info toasts auto-dismiss after 4s, the newest on top', () => {
		setup();
		fireEvent.click(screen.getByText('ok'));
		fireEvent.click(screen.getByText('info'));
		// Oldest first in the DOM; the viewport reverses them visually, so the newest is on top.
		expect(toastTexts()).toEqual([expect.stringContaining('Saved'), expect.stringContaining('FYI')]);
		expect(screen.getByRole('region', { name: /Notifications/ }).querySelector('ol')!.className).toContain('flex-col-reverse');
		act(() => {
			vi.advanceTimersByTime(3999);
		});
		expect(toastItems()).toHaveLength(2);
		act(() => {
			vi.advanceTimersByTime(1);
		});
		expect(toastItems()).toHaveLength(0);
		expect(screen.queryByText('Saved')).toBeNull();
		expect(screen.queryByText('FYI')).toBeNull();
	});

	it('an error toast stays until dismissed', () => {
		setup();
		fireEvent.click(screen.getByText('fail'));
		expect(screen.getByRole('listitem').textContent).toContain('Daemon is not running');
		act(() => {
			vi.advanceTimersByTime(60_000);
		});
		expect(screen.getByRole('listitem')).toBeTruthy();
		fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
		expect(screen.queryByRole('listitem')).toBeNull();
	});

	it('dismissing a persistent error does not affect other toasts', () => {
		setup();
		fireEvent.click(screen.getByText('fail'));
		fireEvent.click(screen.getByText('ok'));
		// The error toast was added first, so in DOM order its dismiss button is the first one.
		fireEvent.click(screen.getAllByRole('button', { name: 'Dismiss' })[0]!);
		expect(toastTexts()).toEqual([expect.stringContaining('Saved')]);
	});

	it('draws the toasts in a labelled region of notifications', () => {
		setup();
		const region = screen.getByRole('region', { name: /Notifications/ });
		fireEvent.click(screen.getByText('ok'));
		expect(region).toContainElement(screen.getByRole('listitem'));
	});

	it('announces an error assertively and success and info politely', async () => {
		setup();
		fireEvent.click(screen.getByText('fail'));
		fireEvent.click(screen.getByText('ok'));
		fireEvent.click(screen.getByText('info'));
		await flushAnnouncer();
		expect(announcements('assertive')).toEqual([expect.stringContaining('Daemon is not running')]);
		expect(announcements('polite')).toEqual([expect.stringContaining('Saved'), expect.stringContaining('FYI')]);
	});

	it('announces a folded repeat again, with its count', async () => {
		setup();
		fireEvent.click(screen.getByText('ok'));
		await flushAnnouncer();
		fireEvent.click(screen.getByText('ok'));
		await flushAnnouncer();
		expect(announcements('polite')).toContainEqual(expect.stringContaining('Saved ×2'));
	});

	it('removes the hidden announcer a moment after it announced', async () => {
		setup();
		fireEvent.click(screen.getByText('ok'));
		await flushAnnouncer();
		expect(announcements('polite')).toHaveLength(1);
		await act(async () => {
			await vi.advanceTimersByTimeAsync(1500);
		});
		expect(announcements('polite')).toHaveLength(0);
	});

	it('leaves no toast, announcer or later dismissal behind when the provider unmounts', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		const { unmount } = setup();
		fireEvent.click(screen.getByText('ok'));
		fireEvent.click(screen.getByText('info'));
		fireEvent.click(screen.getByText('fail'));
		await flushAnnouncer();
		unmount();
		expect(document.body.textContent).not.toMatch(/Saved|FYI|Daemon/);
		expect(document.querySelector('[role="status"]')).toBeNull();
		await act(async () => {
			await vi.advanceTimersByTimeAsync(10_000);
		});
		expect(error).not.toHaveBeenCalled();
		error.mockRestore();
	});

	it('a toast dismissed by hand is gone for good, whatever its remaining time', () => {
		setup();
		fireEvent.click(screen.getByText('ok'));
		fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
		expect(screen.queryByRole('listitem')).toBeNull();
		act(() => {
			vi.advanceTimersByTime(10_000);
		});
		expect(screen.queryByRole('listitem')).toBeNull();
	});
});

describe('useToast consumers', () => {
	it('do not re-render when a toast comes or goes (the context value is stable)', () => {
		let renders = 0;
		function Counting() {
			const toast = useToast();
			renders++;
			return <button onClick={() => toast.success('Saved')}>ok</button>;
		}
		render(
			<ToastProvider>
				<Counting />
			</ToastProvider>
		);
		const before = renders;
		fireEvent.click(screen.getByText('ok'));
		fireEvent.click(screen.getByText('ok'));
		// The second identical toast folds into the first (Saved ×2): one toast, and still no consumer re-render.
		expect(screen.getByRole('listitem').textContent).toContain('Saved ×2');
		expect(renders).toBe(before);
	});

	it('throws a clear error outside a provider', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		function Bare() {
			useToast();
			return null;
		}
		expect(() => render(<Bare />)).toThrow('useToast must be used inside <ToastProvider>');
		error.mockRestore();
	});
});

describe('ToastProvider stack', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	function Many() {
		const toast = useToast();
		return (
			<>
				{[1, 2, 3, 4, 5, 6, 7].map(n => (
					<button key={n} onClick={() => toast.error(`error ${n}`)}>
						e{n}
					</button>
				))}
				<button onClick={() => toast.success('Saved')}>ok</button>
			</>
		);
	}
	const setupMany = () =>
		render(
			<ToastProvider>
				<Many />
			</ToastProvider>
		);
	// Visible toasts, oldest first (the folded ones carry the hidden attribute and are out of the role queries).
	const shown = toastTexts;

	it('folds an identical toast right after the previous one into a count', () => {
		setup();
		fireEvent.click(screen.getByText('fail'));
		fireEvent.click(screen.getByText('fail'));
		fireEvent.click(screen.getByText('fail'));
		expect(toastItems()).toHaveLength(1);
		expect(screen.getByRole('listitem').textContent).toContain('Daemon is not running ×3');
	});

	it('does not fold toasts that differ by variant or text, nor ones separated by another toast', () => {
		setup();
		fireEvent.click(screen.getByText('fail'));
		fireEvent.click(screen.getByText('ok'));
		fireEvent.click(screen.getByText('fail'));
		expect(toastItems()).toHaveLength(3);
		expect(toastTexts().every(text => !/×\d/.test(text))).toBe(true);
	});

	it('restarts the auto-dismiss of a folded success', () => {
		setup();
		fireEvent.click(screen.getByText('ok'));
		act(() => {
			vi.advanceTimersByTime(3000);
		});
		fireEvent.click(screen.getByText('ok'));
		act(() => {
			vi.advanceTimersByTime(3000);
		});
		expect(screen.getByRole('listitem').textContent).toContain('Saved ×2');
		act(() => {
			vi.advanceTimersByTime(1000);
		});
		expect(screen.queryByRole('listitem')).toBeNull();
	});

	it('shows five toasts at most, the newest on top, and folds the older errors behind "+N more" without dropping one', () => {
		setupMany();
		for (let n = 1; n <= 7; n++) {
			fireEvent.click(screen.getByText(`e${n}`));
		}
		expect(shown()).toEqual([3, 4, 5, 6, 7].map(n => expect.stringContaining(`error ${n}`)));
		const more = screen.getByRole('button', { name: '+2 more' });
		expect(more).toHaveAttribute('aria-expanded', 'false');
		fireEvent.click(more);
		expect(shown()).toHaveLength(7);
		expect(shown()[0]).toContain('error 1');
		const fewer = screen.getByRole('button', { name: 'Show fewer' });
		expect(fewer).toHaveAttribute('aria-expanded', 'true');
		fireEvent.click(fewer);
		expect(shown()).toHaveLength(5);
	});

	it('keeps announcing the toasts folded behind "+N more"', async () => {
		setupMany();
		for (let n = 1; n <= 7; n++) {
			fireEvent.click(screen.getByText(`e${n}`));
		}
		await flushAnnouncer();
		expect(announcements('assertive')).toHaveLength(7);
	});

	it('shows no fold control up to five toasts', () => {
		setupMany();
		for (let n = 1; n <= 5; n++) {
			fireEvent.click(screen.getByText(`e${n}`));
		}
		expect(shown()).toHaveLength(5);
		expect(screen.queryByRole('button', { name: /more|fewer/i })).toBeNull();
	});

	// jsdom has no layout: assert the classes that keep a long unbreakable word inside the bubble (min-w-0 lets the flex
	// item shrink, the wrap rule breaks the word) and the dismiss button on the first line of a multi-line message.
	it('keeps the dismiss button reachable when the message has a long unbreakable word', () => {
		const longWord = 'x'.repeat(100);
		function LongTrigger() {
			const toast = useToast();
			return <button onClick={() => toast.error(`failed: ${longWord}`)}>long</button>;
		}
		render(
			<ToastProvider>
				<LongTrigger />
			</ToastProvider>
		);
		fireEvent.click(screen.getByText('long'));
		const bubble = screen.getByRole('listitem');
		const message = within(bubble).getByText(/failed: x+/);
		expect(message.className).toContain('min-w-0');
		expect(message.className).toMatch(/break-words|\[overflow-wrap:anywhere\]/);
		// Top right, level with the first line, whatever the message length.
		expect(bubble.className).toContain('items-start');
		expect(bubble.className).not.toContain('items-center');
		const dismiss = screen.getByRole('button', { name: 'Dismiss' });
		expect(dismiss.className).not.toContain('opacity-60');
		// A 12px icon alone is a poor target: the padding makes the hit area larger without moving the icon.
		expect(dismiss.className).toMatch(/\bp-1\b/);
	});

	it('writes the message in the content ink on every variant, with a thick accent edge', () => {
		setup();
		fireEvent.click(screen.getByText('fail'));
		fireEvent.click(screen.getByText('ok'));
		fireEvent.click(screen.getByText('info'));
		expect(toastItems()).toHaveLength(3);
		for (const bubble of toastItems()) {
			expect(bubble.className).toContain('text-content');
			expect(bubble.className).toContain('border-l-4');
			expect(bubble.className).not.toMatch(/text-(danger|success)-text|text-primary\b/);
		}
	});

	// A red circled cross at the left of an error looks like a second close button next to the real one.
	it('draws no icon on an error toast, only its dismiss button, while success and info keep theirs', () => {
		setup();
		fireEvent.click(screen.getByText('fail'));
		fireEvent.click(screen.getByText('ok'));
		fireEvent.click(screen.getByText('info'));
		const [error, ...others] = toastItems();
		expect(error!.querySelectorAll('svg')).toHaveLength(1);
		expect(error!.querySelector('button svg')).not.toBeNull();
		for (const bubble of others) {
			expect(bubble.querySelectorAll('svg')).toHaveLength(2);
		}
	});

	it('brings the next older toast into view when a shown one is dismissed', () => {
		setupMany();
		for (let n = 1; n <= 6; n++) {
			fireEvent.click(screen.getByText(`e${n}`));
		}
		expect(shown().some(text => text.includes('error 1'))).toBe(false);
		// The newest is the last in DOM order.
		fireEvent.click(screen.getAllByRole('button', { name: 'Dismiss' }).at(-1)!);
		expect(shown()).toHaveLength(5);
		expect(shown().some(text => text.includes('error 1'))).toBe(true);
		expect(screen.queryByRole('button', { name: /more/i })).toBeNull();
	});
});

describe('error toast with autoDismiss', () => {
	it('leaves by itself after a few seconds, while a plain error stays', () => {
		vi.useFakeTimers();
		let toast!: ReturnType<typeof useToast>;
		function Grab() {
			toast = useToast();
			return null;
		}
		render(
			<ToastProvider>
				<Grab />
			</ToastProvider>
		);
		act(() => {
			toast.error('transient one', { autoDismiss: true });
			toast.error('sticky one');
		});
		expect(toastItems()).toHaveLength(2);
		act(() => {
			vi.advanceTimersByTime(6000);
		});
		expect(toastTexts()).toEqual([expect.stringContaining('sticky one')]);
		vi.useRealTimers();
	});
});

describe('ToastProvider under StrictMode', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	// StrictMode mounts, cleans up and mounts again: a toast added from a mount effect must still leave by itself.
	function AddOnMount({ autoDismiss }: { autoDismiss: boolean }) {
		const toast = useToast();
		// A ref survives the StrictMode remount: the toast is added once, in the first mount only.
		const added = React.useRef(false);
		React.useEffect(() => {
			if (added.current) {
				return;
			}
			added.current = true;
			if (autoDismiss) {
				toast.error('from a mount effect', { autoDismiss: true });
			} else {
				toast.success('from a mount effect');
			}
		}, [toast, autoDismiss]);
		return null;
	}

	it.each([
		['a success toast', false],
		['an error toast with autoDismiss', true],
	])('%s added from a mount effect still leaves by itself', (_name, autoDismiss) => {
		render(
			<React.StrictMode>
				<ToastProvider>
					<AddOnMount autoDismiss={autoDismiss} />
				</ToastProvider>
			</React.StrictMode>
		);
		expect(toastItems()).toHaveLength(1);
		act(() => {
			vi.advanceTimersByTime(6000);
		});
		expect(toastItems()).toHaveLength(0);
	});
});
