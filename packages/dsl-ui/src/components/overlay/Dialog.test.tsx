import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Dialog } from './Dialog.js';
import { Popover } from './Popover.js';

// Radix attaches its outside-press listener one macrotask after the dialog mounts, and settles a press on the click that follows it.
async function settle() {
	await act(async () => {
		await new Promise(resolve => setTimeout(resolve, 0));
	});
}

// A press that starts and ends on the backdrop.
async function pressBackdrop() {
	const backdrop = screen.getByTestId('dialog-backdrop');
	fireEvent.pointerDown(backdrop);
	fireEvent.click(backdrop);
	await settle();
}

describe('Dialog', () => {
	it('renders the trigger element', () => {
		render(
			<Dialog title="Test Dialog" trigger={<button>Open</button>}>
				<p>body</p>
			</Dialog>
		);
		expect(screen.getByRole('button', { name: 'Open' })).toBeInTheDocument();
	});

	it('dialog is not visible initially in uncontrolled mode', () => {
		render(
			<Dialog title="Test Dialog" trigger={<button>Open</button>}>
				<p>body</p>
			</Dialog>
		);
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
	});

	it('clicking the trigger opens the dialog and shows the title', async () => {
		const user = userEvent.setup();
		render(
			<Dialog title="Rename file" trigger={<button>Open</button>}>
				<p>body</p>
			</Dialog>
		);
		await user.click(screen.getByRole('button', { name: 'Open' }));
		expect(screen.getByRole('dialog')).toBeInTheDocument();
		expect(screen.getByText('Rename file')).toBeInTheDocument();
	});

	// Was h-4 w-4 (16px); other size="sm" buttons (Breadcrumb, Pagination) use 14px icons.
	it('close icon matches the 14px scale shared with other size="sm" buttons', async () => {
		const user = userEvent.setup();
		render(
			<Dialog title="Rename file" trigger={<button>Open</button>}>
				<p>body</p>
			</Dialog>
		);
		await user.click(screen.getByRole('button', { name: 'Open' }));
		const icon = screen.getByRole('button', { name: 'Close dialog' }).querySelector('svg');
		expect(icon).toHaveClass('h-3.5', 'w-3.5');
		expect(icon).not.toHaveClass('h-4', 'w-4');
	});

	it('ESC key closes the dialog', async () => {
		const user = userEvent.setup();
		render(
			<Dialog title="Test Dialog" trigger={<button>Open</button>}>
				<p>body</p>
			</Dialog>
		);
		await user.click(screen.getByRole('button', { name: 'Open' }));
		expect(screen.getByRole('dialog')).toBeInTheDocument();
		await user.keyboard('{Escape}');
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
	});

	it('clicking the backdrop closes the dialog', async () => {
		const user = userEvent.setup();
		render(
			<Dialog title="Test Dialog" trigger={<button>Open</button>}>
				<p>body</p>
			</Dialog>
		);
		await user.click(screen.getByRole('button', { name: 'Open' }));
		expect(screen.getByRole('dialog')).toBeInTheDocument();
		await settle();
		// A press on the backdrop element itself (not the dialog panel)
		await pressBackdrop();
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
	});

	it('Tab key cycles focus within the dialog (focus trap)', async () => {
		const user = userEvent.setup();
		render(
			<Dialog title="Test Dialog" trigger={<button>Open</button>} actions={<button>Confirm</button>}>
				<button>Inside</button>
			</Dialog>
		);
		await user.click(screen.getByRole('button', { name: 'Open' }));
		const dialog = screen.getByRole('dialog');
		// All focusable elements inside dialog (Close button + Inside button + Confirm button)
		const focusable = within(dialog).getAllByRole('button');
		expect(focusable.length).toBeGreaterThanOrEqual(2);

		// Tab through all elements - focus must not leave the dialog
		for (let i = 0; i < focusable.length + 2; i++) {
			await user.tab();
			expect(dialog.contains(document.activeElement)).toBe(true);
		}
	});

	it('has role="dialog" and aria-modal="true" when open', async () => {
		const user = userEvent.setup();
		render(
			<Dialog title="Accessible Dialog" trigger={<button>Open</button>}>
				<p>body</p>
			</Dialog>
		);
		await user.click(screen.getByRole('button', { name: 'Open' }));
		const dialog = screen.getByRole('dialog');
		expect(dialog).toHaveAttribute('aria-modal', 'true');
	});

	it('renders children inside the dialog body', async () => {
		const user = userEvent.setup();
		render(
			<Dialog title="Test Dialog" trigger={<button>Open</button>}>
				<p>Dialog body content</p>
			</Dialog>
		);
		await user.click(screen.getByRole('button', { name: 'Open' }));
		expect(screen.getByText('Dialog body content')).toBeInTheDocument();
	});

	it('renders actions in the footer', async () => {
		const user = userEvent.setup();
		render(
			<Dialog title="Test Dialog" trigger={<button>Open</button>} actions={<button>Save</button>}>
				<p>body</p>
			</Dialog>
		);
		await user.click(screen.getByRole('button', { name: 'Open' }));
		expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
	});

	it('onOpenChange is called when dialog is closed via ESC', async () => {
		const user = userEvent.setup();
		const onOpenChange = vi.fn();
		render(
			<Dialog title="Controlled" open={true} onOpenChange={onOpenChange}>
				<p>body</p>
			</Dialog>
		);
		expect(screen.getByRole('dialog')).toBeInTheDocument();
		await user.keyboard('{Escape}');
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	it('Escape calls the LATEST onOpenChange, not the one from the first render', () => {
		const first = vi.fn();
		const latest = vi.fn();
		const { rerender } = render(
			<Dialog title="T" open={true} onOpenChange={first}>
				<p>body</p>
			</Dialog>
		);
		rerender(
			<Dialog title="T" open={true} onOpenChange={latest}>
				<p>body</p>
			</Dialog>
		);
		fireEvent.keyDown(document, { key: 'Escape' });
		expect(latest).toHaveBeenCalledExactlyOnceWith(false);
		expect(first).not.toHaveBeenCalled();
	});

	it('Escape on a closed controlled dialog does nothing and is not swallowed', () => {
		const onOpenChange = vi.fn();
		render(
			<Dialog title="T" open={false} onOpenChange={onOpenChange}>
				<p>body</p>
			</Dialog>
		);
		expect(fireEvent.keyDown(document, { key: 'Escape' })).toBe(true);
		expect(onOpenChange).not.toHaveBeenCalled();
	});

	it('a controlled dialog stays open until the parent says otherwise', async () => {
		const user = userEvent.setup();
		const onOpenChange = vi.fn();
		render(
			<Dialog title="T" open={true} onOpenChange={onOpenChange}>
				<p>body</p>
			</Dialog>
		);
		await user.keyboard('{Escape}');
		await user.click(screen.getByRole('button', { name: 'Close dialog' }));
		expect(onOpenChange).toHaveBeenCalledTimes(2);
		expect(screen.getByRole('dialog')).toBeInTheDocument();
	});

	it('the trigger reports open=true through onOpenChange', async () => {
		const user = userEvent.setup();
		const onOpenChange = vi.fn();
		render(
			<Dialog title="T" trigger={<button>Open</button>} onOpenChange={onOpenChange}>
				<p>body</p>
			</Dialog>
		);
		await user.click(screen.getByRole('button', { name: 'Open' }));
		expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
	});

	it('the close button closes the dialog', async () => {
		const user = userEvent.setup();
		render(
			<Dialog title="T" trigger={<button>Open</button>}>
				<p>body</p>
			</Dialog>
		);
		await user.click(screen.getByRole('button', { name: 'Open' }));
		await user.click(screen.getByRole('button', { name: 'Close dialog' }));
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
	});

	it('clicking inside the panel does not close it', async () => {
		const user = userEvent.setup();
		render(
			<Dialog title="T" trigger={<button>Open</button>}>
				<p>body text</p>
			</Dialog>
		);
		await user.click(screen.getByRole('button', { name: 'Open' }));
		await user.click(screen.getByText('body text'));
		await user.click(screen.getByText('T'));
		expect(screen.getByRole('dialog')).toBeInTheDocument();
	});

	it('is named by its title (aria-labelledby points at the heading)', async () => {
		const user = userEvent.setup();
		render(
			<Dialog title="Rename file" trigger={<button>Open</button>}>
				<p>body</p>
			</Dialog>
		);
		await user.click(screen.getByRole('button', { name: 'Open' }));
		expect(screen.getByRole('dialog', { name: 'Rename file' })).toBeInTheDocument();
	});

	it('moves focus into the dialog on open and gives it back to the trigger on close', async () => {
		const user = userEvent.setup();
		render(
			<Dialog title="T" trigger={<button>Open</button>}>
				<p>body</p>
			</Dialog>
		);
		const trigger = screen.getByRole('button', { name: 'Open' });
		await user.click(trigger);
		await waitFor(() => {
			expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close dialog' }));
		});
		await user.keyboard('{Escape}');
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
		expect(document.activeElement).toBe(trigger);
	});

	it('Shift+Tab on the first focusable wraps to the last, Tab on the last wraps to the first', async () => {
		const user = userEvent.setup();
		render(
			<Dialog title="T" trigger={<button>Open</button>} actions={<button>Confirm</button>}>
				<p>body</p>
			</Dialog>
		);
		await user.click(screen.getByRole('button', { name: 'Open' }));
		const close = screen.getByRole('button', { name: 'Close dialog' });
		const confirm = screen.getByRole('button', { name: 'Confirm' });
		await waitFor(() => expect(document.activeElement).toBe(close));
		await user.tab({ shift: true });
		expect(document.activeElement).toBe(confirm);
		await user.tab();
		expect(document.activeElement).toBe(close);
	});

	// Radix traps the focus (focusin outside the dialog sends it back, Tab at the edges wraps) and hides the rest of the page from assistive technology.
	describe('focus trap edge cases', () => {
		function renderOpen(actions?: React.ReactNode, children: React.ReactNode = <button>Inside</button>) {
			return render(
				<>
					<button>Outside before</button>
					<Dialog title="T" open={true} onOpenChange={vi.fn()} actions={actions}>
						{children}
					</Dialog>
					<button>Outside after</button>
				</>
			);
		}

		it('focus moved to a control outside the dialog (before or after it) is sent back inside', () => {
			renderOpen();
			const dialog = screen.getByRole('dialog');
			act(() => screen.getByText('Outside after').focus());
			expect(dialog).toContainElement(document.activeElement as HTMLElement);
			act(() => screen.getByText('Outside before').focus());
			expect(dialog).toContainElement(document.activeElement as HTMLElement);
		});

		it('the rest of the page is hidden from assistive technology while it is open, and visible again after', () => {
			const { rerender } = render(
				<>
					<button>Outside</button>
					<Dialog title="T" open onOpenChange={vi.fn()}>
						<p>body</p>
					</Dialog>
				</>
			);
			expect(screen.queryByRole('button', { name: 'Outside' })).toBeNull();
			rerender(
				<>
					<button>Outside</button>
					<Dialog title="T" open={false} onOpenChange={vi.fn()}>
						<p>body</p>
					</Dialog>
				</>
			);
			expect(screen.getByRole('button', { name: 'Outside' })).toBeInTheDocument();
		});

		it('a disabled last button is not a focus stop: Tab on the last enabled one wraps to the first', async () => {
			const user = userEvent.setup();
			renderOpen(
				<>
					<button>Confirm</button>
					<button disabled>Disabled last</button>
				</>
			);
			act(() => screen.getByRole('button', { name: 'Confirm' }).focus());
			await user.tab();
			expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close dialog' }));
		});

		it('a hidden input is not a focus stop either', async () => {
			const user = userEvent.setup();
			renderOpen(undefined, (
				<>
					<button>Only</button>
					<input type="hidden" name="token" defaultValue="x" />
				</>
			));
			// Close dialog, Only: Only is the last real stop.
			act(() => screen.getByText('Only').focus());
			await user.tab();
			expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close dialog' }));
		});

		it('Tab with focus lost on <body> ends up inside the dialog', async () => {
			const user = userEvent.setup();
			renderOpen();
			act(() => (document.activeElement as HTMLElement | null)?.blur());
			expect(document.activeElement).toBe(document.body);
			await user.tab();
			expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement);
		});

		it('a popover opened from the dialog (portaled outside it) keeps the focus and does not close the dialog', async () => {
			const user = userEvent.setup();
			const onOpenChange = vi.fn();
			render(
				<Dialog title="T" open onOpenChange={onOpenChange}>
					<Popover ariaLabel="Pick" trigger={<button>Pick</button>}>
						<button>Portaled option</button>
					</Popover>
				</Dialog>
			);
			await user.click(screen.getByRole('button', { name: 'Pick' }));
			const option = await screen.findByRole('button', { name: 'Portaled option' });
			expect(screen.getByRole('dialog', { name: 'T' })).not.toContainElement(option);
			act(() => option.focus());
			expect(document.activeElement).toBe(option);
			expect(onOpenChange).not.toHaveBeenCalled();
		});
	});

	it('works in controlled mode: open prop shows the dialog without a trigger', () => {
		render(
			<Dialog title="Controlled Dialog" open={true} onOpenChange={vi.fn()}>
				<p>controlled body</p>
			</Dialog>
		);
		expect(screen.getByRole('dialog')).toBeInTheDocument();
		expect(screen.getByText('Controlled Dialog')).toBeInTheDocument();
	});
});

// The dialog moved the focus to its first control (the close button) one frame after opening, taking it from a field that had
// asked for it (a PIN field with `autoFocus`): the field, or any element marked data-autofocus, keeps the focus.
describe('Dialog initial focus', () => {
	const open = async (children: React.ReactNode) => {
		const user = userEvent.setup();
		render(
			<Dialog title="T" trigger={<button>Open</button>}>
				{children}
			</Dialog>
		);
		await user.click(screen.getByRole('button', { name: 'Open' }));
		await screen.findByRole('dialog');
		// The initial focus is decided one animation frame after the dialog mounts.
		await new Promise(resolve => setTimeout(resolve, 60));
		return user;
	};

	it('keeps the focus on a field that took it itself (React autoFocus)', async () => {
		await open(<input aria-label="PIN" autoFocus />);
		expect(document.activeElement).toBe(screen.getByLabelText('PIN'));
	});

	it('gives the focus to the element marked data-autofocus, not to the first control', async () => {
		await open(
			<div>
				<input aria-label="First" />
				<input aria-label="Second" data-autofocus="" />
			</div>
		);
		expect(document.activeElement).toBe(screen.getByLabelText('Second'));
	});

	it('goes to the first control of the body (not the close button of the header) when nothing asks for the focus', async () => {
		await open(
			<div>
				<input aria-label="Name" />
				<input aria-label="Other" />
			</div>
		);
		expect(document.activeElement).toBe(screen.getByLabelText('Name'));
	});

	it('goes to the close button when the body has nothing to focus', async () => {
		await open(<p>Only text</p>);
		expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close dialog' }));
	});

	it('ignores a marked element that cannot take the focus and falls back to the first control', async () => {
		await open(<input aria-label="Locked" data-autofocus="" disabled />);
		expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close dialog' }));
	});

	it('still returns the focus to the trigger when it closes', async () => {
		const user = await open(<input aria-label="PIN" autoFocus />);
		await user.keyboard('{Escape}');
		expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open' }));
	});
});

describe('Dialog body text size', () => {
	it('sets its own text size, smaller than the title, so a bare Text with size inherit does not look like a title', async () => {
		const user = userEvent.setup();
		render(
			<Dialog title="Sized" trigger={<button>Open sized</button>}>
				<p>Body sentence</p>
			</Dialog>
		);
		await user.click(screen.getByRole('button', { name: 'Open sized' }));
		const body = screen.getByText('Body sentence').parentElement!;
		expect(body).toHaveClass('text-sm');
		expect(screen.getByRole('heading', { name: 'Sized' })).toHaveClass('text-base');
	});
});

describe('Dialog dismissible', () => {
	function Locked({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
		return (
			<Dialog title="Busy" open dismissible={false} onOpenChange={onOpenChange}>
				<p>working</p>
			</Dialog>
		);
	}

	it('dismissible false: Escape, the backdrop and the header close button do not close it', async () => {
		const user = userEvent.setup();
		const onOpenChange = vi.fn();
		render(<Locked onOpenChange={onOpenChange} />);
		await settle();
		await user.keyboard('{Escape}');
		await pressBackdrop();
		fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
		expect(onOpenChange).not.toHaveBeenCalled();
		expect(screen.getByRole('dialog')).toBeInTheDocument();
	});

	it('dismissible false: the close button says why it is off', () => {
		render(<Locked onOpenChange={() => undefined} />);
		const close = screen.getByRole('button', { name: 'Close dialog' });
		expect(close).toBeDisabled();
		expect(close).toHaveAccessibleDescription(/\S/);
	});

	it('dismissible (default) still closes on Escape', async () => {
		const user = userEvent.setup();
		const onOpenChange = vi.fn();
		render(
			<Dialog title="Free" open onOpenChange={onOpenChange}>
				<p>idle</p>
			</Dialog>
		);
		await user.keyboard('{Escape}');
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});
});

describe('Dialog mounted already open', () => {
	function Host({ show }: { show: boolean }) {
		return (
			<div>
				<button>Opener</button>
				{show ? (
					<Dialog title="Fork" open onOpenChange={() => undefined}>
						<p>body</p>
					</Dialog>
				) : null}
			</div>
		);
	}

	it('gives the focus back to the opener when it unmounts while open', async () => {
		const { rerender } = render(<Host show={false} />);
		const opener = screen.getByRole('button', { name: 'Opener' });
		opener.focus();
		rerender(<Host show />);
		await waitFor(() => expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true));
		rerender(<Host show={false} />);
		// Radix gives the focus back one task after the dialog is gone.
		await waitFor(() => expect(opener).toHaveFocus());
	});
});

describe('Dialog Escape', () => {
	it('is handled before the page: a document bubble listener does not see it', () => {
		const pageShortcut = vi.fn();
		document.addEventListener('keydown', pageShortcut);
		render(
			<Dialog title="Confirm" open onOpenChange={() => undefined}>
				<button>Cancel</button>
			</Dialog>
		);
		screen.getByRole('button', { name: 'Cancel' }).focus();
		fireEvent.keyDown(screen.getByRole('button', { name: 'Cancel' }), { key: 'Escape' });
		document.removeEventListener('keydown', pageShortcut);
		expect(pageShortcut).not.toHaveBeenCalled();
	});

	it('ignores an Escape whose target is outside the dialog (a popover portaled elsewhere)', () => {
		const onOpenChange = vi.fn();
		render(
			<div>
				<button>Outside</button>
				<Dialog title="Confirm" open onOpenChange={onOpenChange}>
					<p>body</p>
				</Dialog>
			</div>
		);
		// The page behind a modal is aria-hidden, so it is found by text.
		fireEvent.keyDown(screen.getByText('Outside'), { key: 'Escape' });
		expect(onOpenChange).not.toHaveBeenCalled();
		expect(screen.getByRole('dialog')).toBeInTheDocument();
	});

	it('an Escape inside a popover opened from the dialog closes the popover only, the next one closes the dialog', async () => {
		const user = userEvent.setup();
		const onOpenChange = vi.fn();
		render(
			<Dialog title="Confirm" open onOpenChange={onOpenChange}>
				<Popover ariaLabel="Pick" trigger={<button>Pick</button>}>
					<button>Portaled option</button>
				</Popover>
			</Dialog>
		);
		await user.click(screen.getByRole('button', { name: 'Pick' }));
		await screen.findByRole('button', { name: 'Portaled option' });
		await user.keyboard('{Escape}');
		await waitFor(() => expect(screen.queryByRole('button', { name: 'Portaled option' })).toBeNull());
		expect(onOpenChange).not.toHaveBeenCalled();
		await user.keyboard('{Escape}');
		expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
	});
});

describe('Dialog backdrop press', () => {
	it('does not close when the press started inside the dialog and was released on the backdrop', async () => {
		const onOpenChange = vi.fn();
		render(
			<Dialog title="Confirm" open onOpenChange={onOpenChange}>
				<p>body</p>
			</Dialog>
		);
		// The listener must be attached, otherwise this proves nothing (the next test sends the same events from the backdrop and it closes).
		await settle();
		fireEvent.pointerDown(screen.getByText('body'));
		fireEvent.click(screen.getByTestId('dialog-backdrop'));
		await settle();
		expect(onOpenChange).not.toHaveBeenCalled();
	});

	it('closes when the press started and ended on the backdrop', async () => {
		const onOpenChange = vi.fn();
		render(
			<Dialog title="Confirm" open onOpenChange={onOpenChange}>
				<p>body</p>
			</Dialog>
		);
		await settle();
		await pressBackdrop();
		expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
	});
});
