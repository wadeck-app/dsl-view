import { fireEvent, render, screen } from '@testing-library/react';
import type React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Dialog, useDialogRequestClose } from './Dialog.js';
import { DialogCancel } from './DialogCancel.js';
import { DialogForm } from './DialogForm.js';

function setup(props: { dirty?: boolean; dismissible?: boolean } = {}, cancel: React.ReactNode = <DialogCancel />) {
	const onOpenChange = vi.fn();
	render(
		<Dialog title="Edit task" open onOpenChange={onOpenChange} {...props} actions={cancel}>
			<input aria-label="Name" />
		</Dialog>,
	);
	return onOpenChange;
}

describe('DialogCancel', () => {
	it('is a Cancel button by default and closes a clean dialog at once', () => {
		const onOpenChange = setup();
		fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
		expect(onOpenChange).toHaveBeenCalledWith(false);
		expect(screen.queryByRole('alertdialog')).toBeNull();
	});

	it('takes its words from label', () => {
		setup({}, <DialogCancel label="Annuler" />);
		expect(screen.getByRole('button', { name: 'Annuler' })).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
	});

	it('on a dirty dialog it asks "Discard changes?" instead of closing, like the close button', () => {
		const onOpenChange = setup({ dirty: true });
		fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
		expect(onOpenChange).not.toHaveBeenCalled();
		expect(screen.getByRole('alertdialog', { name: 'Discard changes?' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Keep editing' })).toHaveFocus();
		fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	it('locked (dismissible false): off with the same reason as the header close button, and it does nothing', () => {
		const onOpenChange = setup({ dismissible: false, dirty: true });
		const cancel = screen.getByRole('button', { name: 'Cancel' });
		const close = screen.getByRole('button', { name: 'Close dialog' });
		expect(cancel).toBeDisabled();
		expect(close).toBeDisabled();
		expect(cancel).toHaveAccessibleDescription('Not available while the operation runs');
		expect(close).toHaveAccessibleDescription('Not available while the operation runs');
		fireEvent.click(cancel);
		expect(onOpenChange).not.toHaveBeenCalled();
		expect(screen.queryByRole('alertdialog')).toBeNull();
	});

	it('disabled with a reason: off and described', () => {
		const onOpenChange = setup({}, <DialogCancel disabled disabledReason="Saving" />);
		const cancel = screen.getByRole('button', { name: 'Cancel' });
		expect(cancel).toBeDisabled();
		expect(cancel).toHaveAccessibleDescription('Saving');
		fireEvent.click(cancel);
		expect(onOpenChange).not.toHaveBeenCalled();
	});

	it('outside a Dialog it is reported and stays off with a reason', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<DialogCancel />);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('[DialogCancel] "Cancel" is not inside a Dialog'));
		const cancel = screen.getByRole('button', { name: 'Cancel' });
		expect(cancel).toBeDisabled();
		expect(cancel).toHaveAccessibleDescription('Not inside a dialog');
	});

	it('a label that is not a text is reported and the default word is used', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		setup({}, <DialogCancel {...({ label: 5 } as object)} />);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('[DialogCancel] label expects a text but received number'));
		expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
	});

	it('useDialogRequestClose gives code the same guard-aware request', () => {
		function Probe() {
			const request = useDialogRequestClose();
			return <button onClick={() => request?.requestClose()}>{request ? `probe ${request.dismissible}` : 'probe none'}</button>;
		}
		const onOpenChange = setup({ dirty: true }, <Probe />);
		fireEvent.click(screen.getByRole('button', { name: 'probe true' }));
		expect(onOpenChange).not.toHaveBeenCalled();
		expect(screen.getByRole('alertdialog')).toBeInTheDocument();
	});

	it('useDialogRequestClose is null outside a Dialog', () => {
		function Probe() {
			return <span>{useDialogRequestClose() === null ? 'none' : 'some'}</span>;
		}
		render(<Probe />);
		expect(screen.getByText('none')).toBeInTheDocument();
	});
});

// DialogForm puts its own Save and Cancel (ButtonCancel) in the Form's footer, not in Dialog `actions`, and has no `dirty`: there is nothing for DialogCancel to do there.
describe('DialogForm', () => {
	it('keeps its own ButtonCancel and has no DialogCancel in it', () => {
		const onClose = vi.fn();
		render(<DialogForm title="New" visible onClose={onClose} onSubmit={async () => undefined} fields={<input aria-label="Name" />} />);
		expect(screen.getAllByRole('button', { name: 'Cancel' })).toHaveLength(1);
		fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
		expect(onClose).toHaveBeenCalledTimes(1);
	});
});
