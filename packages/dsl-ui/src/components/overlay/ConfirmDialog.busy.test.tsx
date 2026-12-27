import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_LOADING_STYLE } from '../controls/buttons/buttonLoading.js';

import { ConfirmDialog } from './ConfirmDialog.js';

type Props = React.ComponentProps<typeof ConfirmDialog>;

function setup(props: Partial<Props> = {}) {
	const onOpenChange = vi.fn();
	const onConfirm = vi.fn();
	const onCancel = vi.fn();
	const base: Props = { open: true, title: 'Stop job', message: 'The job will stop.', onOpenChange, onConfirm, onCancel };
	const view = render(<ConfirmDialog {...base} {...props} />);
	const again = (next: Partial<Props>) => view.rerender(<ConfirmDialog {...base} {...props} {...next} />);
	return { onOpenChange, onConfirm, onCancel, again };
}

describe('ConfirmDialog busy', () => {
	it('shows the wait on the confirm button and turns the cancel button off', async () => {
		setup({ busy: true });

		const confirm = screen.getByRole('button', { name: 'Confirm' });
		expect(confirm).toBeDisabled();
		expect(confirm).toHaveAttribute('aria-busy', 'true');
		// the default wait effect appears after a short delay (no flash for a fast request)
		await waitFor(() => expect(confirm).toHaveAttribute('data-loading', DEFAULT_LOADING_STYLE));
		expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
	});

	it('is not busy by default: both buttons are usable and nothing is loading', () => {
		setup();

		const confirm = screen.getByRole('button', { name: 'Confirm' });
		expect(confirm).toBeEnabled();
		expect(confirm).not.toHaveAttribute('aria-busy');
		expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
	});

	it('Escape does nothing while busy, and closes again once the request is over', async () => {
		const { onOpenChange, onCancel, again } = setup({ busy: true });

		await userEvent.setup().keyboard('{Escape}');
		expect(onOpenChange).not.toHaveBeenCalled();
		expect(onCancel).not.toHaveBeenCalled();
		expect(screen.getByRole('dialog')).toBeInTheDocument();

		again({ busy: false });
		await userEvent.setup().keyboard('{Escape}');
		expect(onOpenChange).toHaveBeenCalledWith(false);
		expect(onCancel).toHaveBeenCalledTimes(1);
	});

	it('a click on the backdrop does nothing while busy', async () => {
		const { onOpenChange, onCancel } = setup({ busy: true });

		await userEvent.setup().click(screen.getByTestId('dialog-backdrop'));

		expect(onOpenChange).not.toHaveBeenCalled();
		expect(onCancel).not.toHaveBeenCalled();
	});

	it('the header close control is off while busy and does nothing', () => {
		const { onOpenChange, onCancel } = setup({ busy: true });

		const close = screen.getByRole('button', { name: 'Close dialog' });
		expect(close).toBeDisabled();
		fireEvent.click(close);

		expect(onOpenChange).not.toHaveBeenCalled();
		expect(onCancel).not.toHaveBeenCalled();
	});

	it('the confirm button cannot run onConfirm a second time while busy', async () => {
		const { onConfirm } = setup({ busy: true });

		await userEvent.setup().click(screen.getByRole('button', { name: 'Confirm' }));

		expect(onConfirm).not.toHaveBeenCalled();
	});

	it('the focus stays on the very same button when busy toggles on and off', async () => {
		const { again } = setup({ initialFocus: 'confirm' });
		const confirm = screen.getByRole('button', { name: 'Confirm' });
		await waitFor(() => expect(document.activeElement).toBe(confirm));

		again({ initialFocus: 'confirm', busy: true });
		expect(screen.getByRole('button', { name: 'Confirm' })).toBe(confirm);
		expect(document.activeElement).toBe(confirm);

		again({ initialFocus: 'confirm', busy: false });
		expect(screen.getByRole('button', { name: 'Confirm' })).toBe(confirm);
		expect(document.activeElement).toBe(confirm);
	});

	it('does not close the dialog by itself when busy ends (the caller decides)', () => {
		const { onOpenChange, again } = setup({ busy: true });

		again({ busy: false });

		expect(onOpenChange).not.toHaveBeenCalled();
		expect(screen.getByRole('dialog')).toBeInTheDocument();
	});
});

describe('ConfirmDialog error', () => {
	it('shows the error as an alert inside the open dialog, above the buttons, and keeps the dialog open', () => {
		const { onOpenChange } = setup({ error: 'The server refused: job 12 is locked.' });

		const dialog = screen.getByRole('dialog');
		const alert = within(dialog).getByRole('alert');
		expect(alert).toHaveTextContent('The server refused: job 12 is locked.');
		// above the footer buttons in DOM order
		const confirm = within(dialog).getByRole('button', { name: 'Confirm' });
		expect(alert.compareDocumentPosition(confirm) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		// the message is still there, and the buttons stay usable so the user can retry
		expect(within(dialog).getByText('The job will stop.')).toBeInTheDocument();
		expect(confirm).toBeEnabled();
		expect(onOpenChange).not.toHaveBeenCalled();
	});

	it('is built with the Banner component (danger variant), not a hand-made block', () => {
		setup({ error: 'boom' });

		expect(screen.getByRole('alert').className).toContain('border-danger');
	});

	it('shows no alert without an error, and for an empty string', () => {
		const { again } = setup();
		expect(screen.queryByRole('alert')).toBeNull();

		again({ error: '' });
		expect(screen.queryByRole('alert')).toBeNull();
	});

	it('clears when the caller passes undefined, and a new error replaces the old one', () => {
		const { again } = setup({ error: 'first' });
		expect(screen.getByRole('alert')).toHaveTextContent('first');

		again({ error: 'second' });
		expect(screen.getAllByRole('alert')).toHaveLength(1);
		expect(screen.getByRole('alert')).toHaveTextContent('second');

		again({ error: undefined });
		expect(screen.queryByRole('alert')).toBeNull();
		expect(screen.getByRole('dialog')).toBeInTheDocument();
	});

	it('the user can retry: the confirm button still runs onConfirm with an error shown', async () => {
		const { onConfirm } = setup({ error: 'boom' });

		await userEvent.setup().click(screen.getByRole('button', { name: 'Confirm' }));

		expect(onConfirm).toHaveBeenCalledTimes(1);
	});
});

describe('ConfirmDialog announcements', () => {
	it('the dialog is described by the message, and the description is not the error', () => {
		setup({ error: 'boom' });

		const dialog = screen.getByRole('dialog');
		const describedBy = dialog.getAttribute('aria-describedby');
		expect(describedBy).toBeTruthy();
		const target = document.getElementById(describedBy as string);
		expect(target).toHaveTextContent('The job will stop.');
		expect(target).not.toHaveTextContent('boom');
		expect(dialog).toHaveAccessibleDescription('The job will stop.');
	});
});

describe('ConfirmDialog onCancel', () => {
	it('is called when the user clicks Cancel, next to onOpenChange(false)', async () => {
		const { onCancel, onOpenChange, onConfirm } = setup();

		await userEvent.setup().click(screen.getByRole('button', { name: 'Cancel' }));

		expect(onCancel).toHaveBeenCalledTimes(1);
		expect(onOpenChange).toHaveBeenCalledWith(false);
		expect(onOpenChange).toHaveBeenCalledTimes(1);
		expect(onConfirm).not.toHaveBeenCalled();
	});

	it('is called on Escape, once, next to onOpenChange(false)', async () => {
		const { onCancel, onOpenChange } = setup();

		await userEvent.setup().keyboard('{Escape}');

		expect(onCancel).toHaveBeenCalledTimes(1);
		expect(onOpenChange).toHaveBeenCalledWith(false);
		expect(onOpenChange).toHaveBeenCalledTimes(1);
	});

	it('is called on a backdrop click and on the header close control', async () => {
		const { onCancel } = setup();
		const user = userEvent.setup();

		await user.click(screen.getByRole('button', { name: 'Close dialog' }));
		expect(onCancel).toHaveBeenCalledTimes(1);

		await user.click(screen.getByTestId('dialog-backdrop'));
		expect(onCancel).toHaveBeenCalledTimes(2);
	});

	it('is not called by the confirm button', async () => {
		const { onCancel } = setup();

		await userEvent.setup().click(screen.getByRole('button', { name: 'Confirm' }));

		expect(onCancel).not.toHaveBeenCalled();
	});

	it('is optional: Cancel still closes without it', async () => {
		const onOpenChange = vi.fn();
		render(<ConfirmDialog open title="T" message="m" onOpenChange={onOpenChange} onConfirm={vi.fn()} />);

		await userEvent.setup().click(screen.getByRole('button', { name: 'Cancel' }));

		expect(onOpenChange).toHaveBeenCalledWith(false);
	});
});

describe('ConfirmDialog initialFocus', () => {
	it('a danger confirmation opens on Cancel by default', async () => {
		setup({ confirmVariant: 'danger' });

		await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' })));
	});

	it('the default variant is danger, so it opens on Cancel too', async () => {
		setup();

		await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' })));
	});

	it('Enter on a danger confirmation does not confirm', async () => {
		const { onConfirm } = setup();
		await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' })));

		await userEvent.setup().keyboard('{Enter}');

		expect(onConfirm).not.toHaveBeenCalled();
	});

	it('a primary confirmation keeps the current behaviour (the first control of the dialog, the close button)', async () => {
		setup({ confirmVariant: 'primary' });

		await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close dialog' })));
	});

	it('initialFocus confirm puts the focus on the confirm button, even for danger', async () => {
		setup({ confirmVariant: 'danger', initialFocus: 'confirm' });

		await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Confirm' })));
	});

	it('initialFocus cancel puts the focus on Cancel, even for primary', async () => {
		setup({ confirmVariant: 'primary', initialFocus: 'cancel' });

		await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' })));
	});

});
