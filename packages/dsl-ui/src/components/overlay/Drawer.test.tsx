import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Drawer, useDrawerClose } from './Drawer.js';
import { Popover } from './Popover.js';

function renderDrawer(props: Partial<React.ComponentProps<typeof Drawer>> = {}) {
	const defaultProps = {
		open: true,
		onClose: vi.fn(),
		title: 'Test Drawer',
		children: <p>Drawer content</p>,
	};
	return render(<Drawer {...defaultProps} {...props} />);
}

// Open, then closed: the drawer is mounted for the slide-out, so its closed look can be asserted before it goes.
function renderSlidingOut(props: Partial<React.ComponentProps<typeof Drawer>> = {}) {
	const onClose = vi.fn();
	const make = (open: boolean) => (
		<Drawer open={open} onClose={onClose} title="Test Drawer" {...props}>
			<p>Drawer content</p>
		</Drawer>
	);
	const view = render(make(true));
	view.rerender(make(false));
	return { ...view, onClose };
}

// Radix attaches its outside-press listener one macrotask after the drawer mounts, and settles a press on the click that follows it.
async function settle() {
	await act(async () => {
		await new Promise(resolve => setTimeout(resolve, 0));
	});
}

// A press that starts and ends on the backdrop.
async function pressBackdrop() {
	const backdrop = screen.getByTestId('drawer-backdrop');
	fireEvent.pointerDown(backdrop);
	fireEvent.click(backdrop);
	await settle();
}

describe('Drawer', () => {
	it('renders neither the panel nor the backdrop while closed (nothing hides the page)', () => {
		renderDrawer({ open: false });
		expect(screen.queryByTestId('drawer-panel')).toBeNull();
		expect(screen.queryByTestId('drawer-backdrop')).toBeNull();
	});

	it('stays in the DOM, off-screen and inert, while it slides out, then goes', async () => {
		renderSlidingOut({ side: 'right' });
		expect(screen.getByTestId('drawer-panel')).toHaveClass('translate-x-full');
		expect(screen.getByTestId('drawer-panel')).toHaveAttribute('inert');
		await waitFor(() => expect(screen.queryByTestId('drawer-panel')).toBeNull());
		expect(screen.queryByTestId('drawer-backdrop')).toBeNull();
	});

	it('the backdrop fades out and cannot be pressed while it slides out', () => {
		renderSlidingOut();
		const backdrop = screen.getByTestId('drawer-backdrop');
		expect(backdrop.classList.contains('opacity-0')).toBe(true);
		expect(backdrop).toHaveAttribute('inert');
	});

	it('backdrop is visible when open (opacity-100)', () => {
		renderDrawer({ open: true });
		const backdrop = screen.getByTestId('drawer-backdrop');
		expect(backdrop.classList.contains('opacity-100')).toBe(true);
	});

	it('a drawer opened after being closed slides in: the panel first sits off-screen, then moves', () => {
		const onClose = vi.fn();
		const make = (open: boolean) => (
			<Drawer open={open} onClose={onClose} title="T" side="right">
				<p>x</p>
			</Drawer>
		);
		// The test setup runs animation frames at once; hold them to see the frame the panel waits.
		const frames: FrameRequestCallback[] = [];
		vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(callback => {
			frames.push(callback);
			return frames.length;
		});
		const { rerender } = render(make(false));
		rerender(make(true));
		expect(screen.getByTestId('drawer-panel')).toHaveClass('translate-x-full');
		expect(screen.getByTestId('drawer-backdrop')).toHaveClass('opacity-0');
		act(() => frames.forEach(frame => frame(0)));
		expect(screen.getByTestId('drawer-panel')).toHaveClass('translate-x-0');
		expect(screen.getByTestId('drawer-backdrop')).toHaveClass('opacity-100');
	});

	it('shows dialog role when open', () => {
		renderDrawer({ open: true });
		expect(screen.getByRole('dialog')).toBeInTheDocument();
	});

	it('has aria-modal="true" when open', () => {
		renderDrawer({ open: true });
		expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
	});

	it('aria-labelledby references the title element', () => {
		renderDrawer({ open: true, title: 'My Drawer' });
		const dialog = screen.getByRole('dialog');
		const labelledById = dialog.getAttribute('aria-labelledby');
		expect(labelledById).toBeTruthy();
		const titleEl = document.getElementById(labelledById!);
		expect(titleEl).not.toBeNull();
		expect(titleEl!.textContent).toBe('My Drawer');
	});

	it('onClose is called when close button is clicked', () => {
		const onClose = vi.fn();
		renderDrawer({ open: true, onClose });
		fireEvent.click(screen.getByRole('button', { name: 'Close drawer' }));
		expect(onClose).toHaveBeenCalledTimes(1);
	});

	it('onClose is called when backdrop is pressed', async () => {
		const onClose = vi.fn();
		renderDrawer({ open: true, onClose });
		await settle();
		await pressBackdrop();
		expect(onClose).toHaveBeenCalledTimes(1);
	});

	it('does NOT call onClose when clicking inside the panel', async () => {
		const onClose = vi.fn();
		renderDrawer({ open: true, onClose, children: <button>Inside</button> });
		await settle();
		fireEvent.pointerDown(screen.getByRole('button', { name: 'Inside' }));
		fireEvent.click(screen.getByRole('button', { name: 'Inside' }));
		await settle();
		expect(onClose).not.toHaveBeenCalled();
	});

	it('does NOT call onClose when the press started inside the panel and was released on the backdrop', async () => {
		const onClose = vi.fn();
		renderDrawer({ open: true, onClose, children: <button>Inside</button> });
		await settle();
		fireEvent.pointerDown(screen.getByRole('button', { name: 'Inside' }));
		fireEvent.click(screen.getByTestId('drawer-backdrop'));
		await settle();
		expect(onClose).not.toHaveBeenCalled();
	});

	it('onClose is called when Escape key is pressed', () => {
		const onClose = vi.fn();
		renderDrawer({ open: true, onClose });
		fireEvent.keyDown(document, { key: 'Escape' });
		expect(onClose).toHaveBeenCalledTimes(1);
	});

	it('side="right" applies translate-x-full class when closed', () => {
		renderSlidingOut({ side: 'right' });
		expect(screen.getByTestId('drawer-panel').classList.contains('translate-x-full')).toBe(true);
	});

	it('side="right" applies translate-x-0 when open', () => {
		renderDrawer({ open: true, side: 'right' });
		const panel = screen.getByTestId('drawer-panel');
		expect(panel.classList.contains('translate-x-0')).toBe(true);
	});

	it('side="left" applies -translate-x-full class when closed', () => {
		renderSlidingOut({ side: 'left' });
		expect(screen.getByTestId('drawer-panel').classList.contains('-translate-x-full')).toBe(true);
	});

	it('side="bottom" applies translate-y-full class when closed', () => {
		renderSlidingOut({ side: 'bottom' });
		expect(screen.getByTestId('drawer-panel').classList.contains('translate-y-full')).toBe(true);
	});

	it('size="sm" on right side applies w-64', () => {
		renderDrawer({ open: true, side: 'right', size: 'sm' });
		const panel = screen.getByTestId('drawer-panel');
		expect(panel.classList.contains('w-64')).toBe(true);
	});

	it('size="md" on right side applies w-96', () => {
		renderDrawer({ open: true, side: 'right', size: 'md' });
		const panel = screen.getByTestId('drawer-panel');
		expect(panel.classList.contains('w-96')).toBe(true);
	});

	it('size="lg" on right side applies w-[32rem]', () => {
		renderDrawer({ open: true, side: 'right', size: 'lg' });
		const panel = screen.getByTestId('drawer-panel');
		expect(panel.classList.contains('w-[32rem]')).toBe(true);
	});

	it('size="sm" on bottom applies h-48', () => {
		renderDrawer({ open: true, side: 'bottom', size: 'sm' });
		const panel = screen.getByTestId('drawer-panel');
		expect(panel.classList.contains('h-48')).toBe(true);
	});

	it('size="md" on bottom applies h-96', () => {
		renderDrawer({ open: true, side: 'bottom', size: 'md' });
		const panel = screen.getByTestId('drawer-panel');
		expect(panel.classList.contains('h-96')).toBe(true);
	});

	it('size="lg" on bottom applies h-[32rem]', () => {
		renderDrawer({ open: true, side: 'bottom', size: 'lg' });
		const panel = screen.getByTestId('drawer-panel');
		expect(panel.classList.contains('h-[32rem]')).toBe(true);
	});

	it('footer renders when provided', () => {
		renderDrawer({ open: true, footer: <button>Save</button> });
		expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
	});

	it('footer is not rendered when not provided', () => {
		renderDrawer({ open: true });
		// No footer button besides close
		const buttons = screen.getAllByRole('button');
		expect(buttons.length).toBe(1); // only close button
	});

	it('hideCloseButton hides the close button', () => {
		renderDrawer({ open: true, hideCloseButton: true });
		expect(screen.queryByRole('button', { name: 'Close drawer' })).not.toBeInTheDocument();
	});

	it('close button is shown by default', () => {
		renderDrawer({ open: true });
		expect(screen.getByRole('button', { name: 'Close drawer' })).toBeInTheDocument();
	});

	it('children are rendered', () => {
		renderDrawer({ open: true, children: <p>My drawer body text</p> });
		expect(screen.getByText('My drawer body text')).toBeInTheDocument();
	});

	it('focus is trapped: Tab on the last focusable element wraps to the first', async () => {
		const user = userEvent.setup();
		render(
			<Drawer open={true} onClose={vi.fn()} title="Focus Trap Test">
				<button>First</button>
				<button>Second</button>
			</Drawer>
		);
		const panel = screen.getByTestId('drawer-panel');
		const focusable = panel.querySelectorAll<HTMLElement>(
			'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
		);
		expect(focusable.length).toBeGreaterThanOrEqual(2);

		// Place focus on the last focusable element then Tab: should wrap to first
		act(() => {
			focusable[focusable.length - 1].focus();
		});
		expect(document.activeElement).toBe(focusable[focusable.length - 1]);

		await user.tab();
		// After Tab on last element, focus wraps to first
		expect(document.activeElement).toBe(focusable[0]);
	});

	describe('closed state', () => {
		it('is inert while it slides out (out of the tab order and the accessibility tree) and not inert when open', () => {
			const { rerender } = renderDrawer({ open: true });
			expect(screen.getByTestId('drawer-panel')).not.toHaveAttribute('inert');
			rerender(
				<Drawer open={false} onClose={vi.fn()} title="Test Drawer">
					<p>Drawer content</p>
				</Drawer>
			);
			expect(screen.getByTestId('drawer-panel')).toHaveAttribute('inert');
		});

		it('Escape does nothing and is not swallowed while closed', () => {
			const onClose = vi.fn();
			renderDrawer({ open: false, onClose });
			const notCancelled = fireEvent.keyDown(document, { key: 'Escape' });
			expect(onClose).not.toHaveBeenCalled();
			expect(notCancelled).toBe(true);
		});

		it('a press on the backdrop while it slides out does nothing', async () => {
			const { onClose } = renderSlidingOut();
			await pressBackdrop();
			expect(onClose).not.toHaveBeenCalled();
		});

		it('the page is neither hidden from assistive technology nor trapped while closed', () => {
			render(
				<>
					<button>Outside</button>
					<Drawer open={false} onClose={vi.fn()} title="Closed">
						<button>Only</button>
					</Drawer>
				</>
			);
			act(() => screen.getByRole('button', { name: 'Outside' }).focus());
			expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Outside' }));
			expect(screen.queryByRole('button', { name: 'Only' })).toBeNull();
		});

		it('the page is hidden from assistive technology while open and visible again after it closes', async () => {
			const onClose = vi.fn();
			const make = (open: boolean) => (
				<>
					<button>Outside</button>
					<Drawer open={open} onClose={onClose} title="T">
						<p>x</p>
					</Drawer>
				</>
			);
			const { rerender } = render(make(true));
			expect(screen.queryByRole('button', { name: 'Outside' })).toBeNull();
			rerender(make(false));
			await waitFor(() => expect(screen.getByRole('button', { name: 'Outside' })).toBeInTheDocument());
		});
	});

	describe('keyboard', () => {
		it('Escape prevents the default action when open', () => {
			renderDrawer({ open: true });
			expect(fireEvent.keyDown(document, { key: 'Escape' })).toBe(false);
		});

		it('Escape is handled before the page: a document bubble listener does not see it', () => {
			const pageShortcut = vi.fn();
			document.addEventListener('keydown', pageShortcut);
			renderDrawer({ open: true, children: <button>Inside</button> });
			fireEvent.keyDown(screen.getByRole('button', { name: 'Inside' }), { key: 'Escape' });
			document.removeEventListener('keydown', pageShortcut);
			expect(pageShortcut).not.toHaveBeenCalled();
		});

		it('ignores an Escape whose target is outside the drawer (an overlay portaled elsewhere)', () => {
			const onClose = vi.fn();
			render(
				<div>
					<button>Outside</button>
					<Drawer open onClose={onClose} title="T">
						<p>x</p>
					</Drawer>
				</div>
			);
			fireEvent.keyDown(screen.getByText('Outside'), { key: 'Escape' });
			expect(onClose).not.toHaveBeenCalled();
		});

		it('Escape calls the LATEST onClose, not the one from the first render', () => {
			const first = vi.fn();
			const latest = vi.fn();
			const { rerender } = render(
				<Drawer open={true} onClose={first} title="T">
					<p>x</p>
				</Drawer>
			);
			rerender(
				<Drawer open={true} onClose={latest} title="T">
					<p>x</p>
				</Drawer>
			);
			fireEvent.keyDown(document, { key: 'Escape' });
			expect(latest).toHaveBeenCalledTimes(1);
			expect(first).not.toHaveBeenCalled();
		});

		it('Shift+Tab on the first focusable wraps to the last one', async () => {
			const user = userEvent.setup();
			render(
				<Drawer open={true} onClose={vi.fn()} title="Trap" hideCloseButton>
					<button>First</button>
					<button>Second</button>
				</Drawer>
			);
			const first = screen.getByText('First');
			const second = screen.getByText('Second');
			act(() => first.focus());
			await user.tab({ shift: true });
			expect(document.activeElement).toBe(second);
		});

		it('Tab from a middle element moves on to the next one (no wrap)', async () => {
			const user = userEvent.setup();
			render(
				<Drawer open={true} onClose={vi.fn()} title="Trap" hideCloseButton>
					<button>First</button>
					<button>Middle</button>
					<button>Last</button>
				</Drawer>
			);
			act(() => screen.getByText('Middle').focus());
			await user.tab();
			expect(document.activeElement).toBe(screen.getByText('Last'));
		});
	});

	describe('disabled controls are not focus stops', () => {
		it('Tab on the last ENABLED control wraps to the first even when a disabled button follows it', async () => {
			const user = userEvent.setup();
			render(
				<Drawer open={true} onClose={vi.fn()} title="Trap" hideCloseButton>
					<button>First</button>
					<button>Second</button>
					<button disabled>Disabled last</button>
				</Drawer>
			);
			act(() => screen.getByText('Second').focus());
			await user.tab();
			expect(document.activeElement).toBe(screen.getByText('First'));
		});

		it('Shift+Tab on the first ENABLED control wraps to the last enabled one even when a disabled button leads', async () => {
			const user = userEvent.setup();
			render(
				<Drawer open={true} onClose={vi.fn()} title="Trap" hideCloseButton>
					<button disabled>Disabled first</button>
					<button>First</button>
					<button>Last</button>
				</Drawer>
			);
			act(() => screen.getByText('First').focus());
			await user.tab({ shift: true });
			expect(document.activeElement).toBe(screen.getByText('Last'));
		});

		it('with nothing focusable inside, Tab cannot leave the modal: focus rests on the panel', async () => {
			const user = userEvent.setup();
			render(
				<Drawer open={true} onClose={vi.fn()} title="Trap" hideCloseButton>
					<p>Read only</p>
				</Drawer>
			);
			const panel = screen.getByTestId('drawer-panel');
			await waitFor(() => expect(document.activeElement).toBe(panel));
			await user.tab();
			expect(document.activeElement).toBe(panel);
			await user.tab({ shift: true });
			expect(document.activeElement).toBe(panel);
		});

		it('Shift+Tab from a middle control moves on to the previous one (no wrap)', async () => {
			const user = userEvent.setup();
			render(
				<Drawer open={true} onClose={vi.fn()} title="Trap" hideCloseButton>
					<button>First</button>
					<button>Middle</button>
					<button>Last</button>
				</Drawer>
			);
			act(() => screen.getByText('Middle').focus());
			await user.tab({ shift: true });
			expect(document.activeElement).toBe(screen.getByText('First'));
		});

		it('a hidden input is not a focus stop either', async () => {
			const user = userEvent.setup();
			render(
				<Drawer open={true} onClose={vi.fn()} title="Trap" hideCloseButton>
					<button>Only</button>
					<input type="hidden" name="token" defaultValue="x" />
				</Drawer>
			);
			act(() => screen.getByText('Only').focus());
			await user.tab();
			expect(document.activeElement).toBe(screen.getByText('Only'));
		});

		it('the initial focus skips a disabled first control', async () => {
			render(
				<Drawer open={true} onClose={vi.fn()} title="Trap" hideCloseButton>
					<button disabled>Disabled first</button>
					<input aria-label="Name" />
				</Drawer>
			);
			await waitFor(() => {
				expect(document.activeElement).toBe(screen.getByLabelText('Name'));
			});
		});
	});

	describe('focus that is outside the open drawer', () => {
		function renderWithOutsideControl() {
			return render(
				<>
					<button>Outside before</button>
					<Drawer open={true} onClose={vi.fn()} title="Trap" hideCloseButton>
						<button>First</button>
						<button>Last</button>
					</Drawer>
					<button>Outside after</button>
				</>
			);
		}

		it('focus moved to a control outside the drawer (before or after it) is sent back inside', () => {
			renderWithOutsideControl();
			const panel = screen.getByTestId('drawer-panel');
			act(() => screen.getByText('Outside after').focus());
			expect(panel).toContainElement(document.activeElement as HTMLElement);
			act(() => screen.getByText('Outside before').focus());
			expect(panel).toContainElement(document.activeElement as HTMLElement);
		});

		it('Tab with focus lost on <body> (nothing focused) ends up inside the drawer', async () => {
			const user = userEvent.setup();
			renderWithOutsideControl();
			act(() => (document.activeElement as HTMLElement | null)?.blur());
			expect(document.activeElement).toBe(document.body);
			await user.tab();
			expect(screen.getByTestId('drawer-panel')).toContainElement(document.activeElement as HTMLElement);
		});

		it('a popover opened from the drawer (portaled outside it) keeps the focus and does not close the drawer', async () => {
			const user = userEvent.setup();
			const onClose = vi.fn();
			render(
				<Drawer open={true} onClose={onClose} title="Trap">
					<Popover ariaLabel="Pick" trigger={<button>Pick</button>}>
						<button>Portaled option</button>
					</Popover>
				</Drawer>
			);
			await user.click(screen.getByRole('button', { name: 'Pick' }));
			const option = await screen.findByRole('button', { name: 'Portaled option' });
			expect(screen.getByTestId('drawer-panel')).not.toContainElement(option);
			act(() => option.focus());
			expect(document.activeElement).toBe(option);
			expect(onClose).not.toHaveBeenCalled();
			await user.keyboard('{Escape}');
			await waitFor(() => expect(screen.queryByRole('button', { name: 'Portaled option' })).toBeNull());
			expect(onClose).not.toHaveBeenCalled();
		});
	});

	describe('naming', () => {
		it('with a title the dialog is labelled by it and has no fallback aria-label', () => {
			renderDrawer({ open: true, title: 'Settings' });
			const dialog = screen.getByRole('dialog', { name: 'Settings' });
			expect(dialog).not.toHaveAttribute('aria-label');
		});

		it('without a title the dialog still has an accessible name, and no aria-labelledby', () => {
			renderDrawer({ open: true, title: undefined });
			const dialog = screen.getByRole('dialog', { name: 'Drawer' });
			expect(dialog).not.toHaveAttribute('aria-labelledby');
			expect(dialog.querySelector('h2')).toBeNull();
		});
	});

	describe('useDrawerClose', () => {
		function CloseFromInside() {
			const close = useDrawerClose();
			return <button onClick={() => close?.()}>Close from inside</button>;
		}

		it('hands the drawer content the close callback of the drawer', () => {
			const onClose = vi.fn();
			renderDrawer({ open: true, onClose, children: <CloseFromInside /> });
			fireEvent.click(screen.getByText('Close from inside'));
			expect(onClose).toHaveBeenCalledTimes(1);
		});

		it('is null outside any drawer', () => {
			let seen: unknown = 'unset';
			function Probe() {
				seen = useDrawerClose();
				return null;
			}
			render(<Probe />);
			expect(seen).toBeNull();
		});
	});

	describe('lifecycle', () => {
		it('stops listening to the keyboard when unmounted while open', () => {
			const onClose = vi.fn();
			const { unmount } = renderDrawer({ open: true, onClose });
			unmount();
			expect(fireEvent.keyDown(document, { key: 'Escape' })).toBe(true);
			expect(onClose).not.toHaveBeenCalled();
		});

		it('leaves the page usable again (not hidden, not scroll-locked) when unmounted while open', () => {
			const { unmount } = render(
				<>
					<button>Outside</button>
					<Drawer open onClose={vi.fn()} title="T">
						<p>x</p>
					</Drawer>
				</>
			);
			unmount();
			expect(document.body).not.toHaveAttribute('data-scroll-locked');
			expect(document.body.style.pointerEvents).not.toBe('none');
		});
	});

	describe('focus management', () => {
		it('moves focus to the first focusable element when opened', async () => {
			renderDrawer({ open: true });
			await waitFor(() => {
				expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close drawer' }));
			});
		});

		it('gives focus back to the element that had it before opening, when closed', async () => {
			const onClose = vi.fn();
			function Host({ open }: { open: boolean }) {
				return (
					<>
						<button>Outer</button>
						<Drawer open={open} onClose={onClose} title="T">
							<p>x</p>
						</Drawer>
					</>
				);
			}
			const { rerender } = render(<Host open={false} />);
			const outer = screen.getByText('Outer');
			outer.focus();
			rerender(<Host open={true} />);
			await waitFor(() => {
				expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close drawer' }));
			});
			rerender(<Host open={false} />);
			expect(document.activeElement).toBe(outer);
		});

		it('gives focus back to the opener when it unmounts while open', async () => {
			function Host({ show }: { show: boolean }) {
				return (
					<>
						<button>Outer</button>
						{show ? (
							<Drawer open onClose={vi.fn()} title="T">
								<p>x</p>
							</Drawer>
						) : null}
					</>
				);
			}
			const { rerender } = render(<Host show={false} />);
			const outer = screen.getByText('Outer');
			outer.focus();
			rerender(<Host show />);
			await waitFor(() => expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true));
			rerender(<Host show={false} />);
			// Radix gives the focus back one task after the drawer is gone.
			await waitFor(() => expect(outer).toHaveFocus());
		});

		it('a field that took the focus itself (React autoFocus) does not make the drawer forget the opener', async () => {
			function Host({ open }: { open: boolean }) {
				return (
					<>
						<button>Outer</button>
						<Drawer open={open} onClose={vi.fn()} title="T">
							<input aria-label="PIN" autoFocus />
						</Drawer>
					</>
				);
			}
			const { rerender } = render(<Host open={false} />);
			const outer = screen.getByText('Outer');
			outer.focus();
			rerender(<Host open />);
			await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('PIN')));
			rerender(<Host open={false} />);
			expect(document.activeElement).toBe(outer);
		});
	});
});

describe('Drawer initial focus', () => {
	it('keeps the focus on a field that took it itself, and honours data-autofocus', async () => {
		const { unmount } = renderDrawer({ children: <input aria-label="PIN" autoFocus /> });
		await new Promise(resolve => setTimeout(resolve, 60));
		expect(document.activeElement).toBe(screen.getByLabelText('PIN'));
		unmount();
		renderDrawer({
			children: (
				<div>
					<input aria-label="First" />
					<input aria-label="Second" data-autofocus="" />
				</div>
			),
		});
		await new Promise(resolve => setTimeout(resolve, 60));
		expect(document.activeElement).toBe(screen.getByLabelText('Second'));
	});
});
