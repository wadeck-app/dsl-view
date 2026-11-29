import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider, useToast } from './Toast.js';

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
	render(
		<ToastProvider>
			<Trigger />
		</ToastProvider>
	);
}

describe('ToastProvider', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	it('success and info toasts are role=status and auto-dismiss after 4s', () => {
		setup();
		fireEvent.click(screen.getByText('ok'));
		fireEvent.click(screen.getByText('info'));
		// Newest first.
		expect(screen.getAllByRole('status').map((el) => el.textContent)).toEqual([expect.stringContaining('FYI'), expect.stringContaining('Saved')]);
		act(() => {
			vi.advanceTimersByTime(4000);
		});
		expect(screen.queryByText('Saved')).toBeNull();
		expect(screen.queryByText('FYI')).toBeNull();
	});

	it('an error toast is role=alert and stays until dismissed', () => {
		setup();
		fireEvent.click(screen.getByText('fail'));
		expect(screen.getByRole('alert').textContent).toContain('Daemon is not running');
		expect(screen.queryByRole('status')).toBeNull();
		act(() => {
			vi.advanceTimersByTime(60_000);
		});
		expect(screen.getByRole('alert')).toBeTruthy();
		fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
		expect(screen.queryByRole('alert')).toBeNull();
	});

	it('dismissing a persistent error does not affect other toasts', () => {
		setup();
		fireEvent.click(screen.getByText('fail'));
		fireEvent.click(screen.getByText('ok'));
		// The error toast was added first, so with the newest on top its dismiss button is the last one.
		fireEvent.click(screen.getAllByRole('button', { name: 'Dismiss' }).at(-1)!);
		expect(screen.queryByRole('alert')).toBeNull();
		expect(screen.getByRole('status').textContent).toContain('Saved');
	});
});

describe('ToastProvider timers', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	it('announces each toast on its own, politely, in a region that is not read as a whole', () => {
		setup();
		const region = document.querySelector('[aria-live]')!;
		expect(region).toHaveAttribute('aria-live', 'polite');
		expect(region).toHaveAttribute('aria-atomic', 'false');
	});

	it('drops the auto-dismiss timer of a toast the user dismissed first', () => {
		setup();
		fireEvent.click(screen.getByText('ok'));
		expect(vi.getTimerCount()).toBe(1);
		fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
		expect(screen.queryByRole('status')).toBeNull();
		expect(vi.getTimerCount()).toBe(0);
	});

	it('leaves no timer behind when the provider unmounts', () => {
		const { unmount } = render(
			<ToastProvider>
				<Trigger />
			</ToastProvider>
		);
		fireEvent.click(screen.getByText('ok'));
		fireEvent.click(screen.getByText('info'));
		expect(vi.getTimerCount()).toBe(2);
		unmount();
		expect(vi.getTimerCount()).toBe(0);
	});

	it('starts no timer for an error, which stays until dismissed', () => {
		setup();
		fireEvent.click(screen.getByText('fail'));
		expect(vi.getTimerCount()).toBe(0);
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
		// The second identical toast folds into the first (Saved ×2): one status, and still no consumer re-render.
		expect(screen.getByRole('status').textContent).toContain('Saved ×2');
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
				{[1, 2, 3, 4, 5, 6, 7].map((n) => (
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
	const shown = () => screen.queryAllByRole('alert').map((el) => el.textContent ?? '');

	it('folds an identical toast right after the previous one into a count', () => {
		setup();
		fireEvent.click(screen.getByText('fail'));
		fireEvent.click(screen.getByText('fail'));
		fireEvent.click(screen.getByText('fail'));
		expect(screen.getAllByRole('alert')).toHaveLength(1);
		expect(screen.getByRole('alert').textContent).toContain('Daemon is not running ×3');
	});

	it('does not fold toasts that differ by variant or text, nor ones separated by another toast', () => {
		setup();
		fireEvent.click(screen.getByText('fail'));
		fireEvent.click(screen.getByText('ok'));
		fireEvent.click(screen.getByText('fail'));
		expect(screen.getAllByRole('alert')).toHaveLength(2);
		expect(screen.getAllByRole('alert').every((el) => !/×d/.test(el.textContent ?? ''))).toBe(true);
	});

	it('restarts the auto-dismiss of a folded success, with a single timer', () => {
		setup();
		fireEvent.click(screen.getByText('ok'));
		act(() => {
			vi.advanceTimersByTime(3000);
		});
		fireEvent.click(screen.getByText('ok'));
		expect(vi.getTimerCount()).toBe(1);
		act(() => {
			vi.advanceTimersByTime(3000);
		});
		expect(screen.getByRole('status').textContent).toContain('Saved ×2');
		act(() => {
			vi.advanceTimersByTime(1000);
		});
		expect(screen.queryByRole('status')).toBeNull();
	});

	it('shows five toasts at most, newest first, and folds the older errors behind "+N more" without dropping one', () => {
		setupMany();
		for (let n = 1; n <= 7; n++) {
			fireEvent.click(screen.getByText(`e${n}`));
		}
		expect(shown()).toEqual([7, 6, 5, 4, 3].map((n) => expect.stringContaining(`error ${n}`)));
		const more = screen.getByRole('button', { name: '+2 more' });
		expect(more).toHaveAttribute('aria-expanded', 'false');
		fireEvent.click(more);
		expect(shown()).toHaveLength(7);
		expect(shown()[6]).toContain('error 1');
		const fewer = screen.getByRole('button', { name: 'Show fewer' });
		expect(fewer).toHaveAttribute('aria-expanded', 'true');
		fireEvent.click(fewer);
		expect(shown()).toHaveLength(5);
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
		const message = screen.getByText(/failed: x+/);
		expect(message.className).toContain('min-w-0');
		expect(message.className).toMatch(/break-words|\[overflow-wrap:anywhere\]/);
		const bubble = screen.getByRole('alert');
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
		for (const bubble of [screen.getByRole('alert'), ...screen.getAllByRole('status')]) {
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
		expect(screen.getByRole('alert').querySelectorAll('svg')).toHaveLength(1);
		expect(screen.getByRole('alert').querySelector('button svg')).not.toBeNull();
		for (const bubble of screen.getAllByRole('status')) {
			expect(bubble.querySelectorAll('svg')).toHaveLength(2);
		}
	});

	it('brings the next older toast into view when a shown one is dismissed', () => {
		setupMany();
		for (let n = 1; n <= 6; n++) {
			fireEvent.click(screen.getByText(`e${n}`));
		}
		expect(shown().some((text) => text.includes('error 1'))).toBe(false);
		fireEvent.click(screen.getAllByRole('button', { name: 'Dismiss' })[0]!);
		expect(shown()).toHaveLength(5);
		expect(shown().some((text) => text.includes('error 1'))).toBe(true);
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
			</ToastProvider>,
		);
		act(() => {
			toast.error('transient one', { autoDismiss: true });
			toast.error('sticky one');
		});
		act(() => {
			vi.advanceTimersByTime(6000);
		});
		expect(screen.queryByText('transient one')).not.toBeInTheDocument();
		expect(screen.getByText('sticky one')).toBeInTheDocument();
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

	// StrictMode mounts, cleans up and mounts again: a toast added from a mount effect used to lose its timer in between.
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
		expect(screen.getAllByText(/from a mount effect/).length).toBeGreaterThan(0);
		act(() => {
			vi.advanceTimersByTime(6000);
		});
		expect(screen.queryByText(/from a mount effect/)).not.toBeInTheDocument();
	});
});
