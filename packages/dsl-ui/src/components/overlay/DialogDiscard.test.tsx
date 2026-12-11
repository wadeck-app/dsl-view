import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Dialog, useDialogClose } from './Dialog.js';

function SaveButton() {
	const close = useDialogClose();
	return <button type="button" onClick={() => close?.()}>Save</button>;
}

function setup(props: { dirty?: boolean; dismissible?: boolean } = {}) {
	const onOpenChange = vi.fn();
	render(
		<Dialog title="Edit task" open onOpenChange={onOpenChange} {...props} actions={<SaveButton />}>
			<input aria-label="Name" />
		</Dialog>,
	);
	return onOpenChange;
}

describe('Dialog dirty guard', () => {
	it('a clean dialog closes at once on the close button, as before', () => {
		const onOpenChange = setup();
		fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
		expect(onOpenChange).toHaveBeenCalledWith(false);
		expect(screen.queryByRole('alertdialog')).toBeNull();
	});

	it('a dirty dialog asks before the close button closes it', () => {
		const onOpenChange = setup({ dirty: true });
		fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
		expect(onOpenChange).not.toHaveBeenCalled();
		expect(screen.getByRole('alertdialog', { name: 'Discard changes?' })).toBeInTheDocument();
	});

	it('Escape on a dirty dialog asks, and Escape again goes back to editing', () => {
		const onOpenChange = setup({ dirty: true });
		fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
		expect(screen.getByRole('alertdialog')).toBeInTheDocument();
		expect(onOpenChange).not.toHaveBeenCalled();
		fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
		expect(screen.queryByRole('alertdialog')).toBeNull();
		expect(onOpenChange).not.toHaveBeenCalled();
	});

	it('Keep editing returns to the form with its content, Discard closes', () => {
		const onOpenChange = setup({ dirty: true });
		fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
		fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
		expect(screen.queryByRole('alertdialog')).toBeNull();
		expect(screen.getByLabelText('Name')).toBeInTheDocument();
		fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
		fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	it('the question takes the focus on Keep editing, the safe answer', () => {
		setup({ dirty: true });
		fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
		expect(screen.getByRole('button', { name: 'Keep editing' })).toHaveFocus();
	});

	it('a button of the dialog that closes it itself (Save) is not asked about', () => {
		const onOpenChange = setup({ dirty: true });
		fireEvent.click(screen.getByRole('button', { name: 'Save' }));
		expect(onOpenChange).toHaveBeenCalledWith(false);
	});

	it('dismissible false still locks everything, the question included', () => {
		const onOpenChange = setup({ dirty: true, dismissible: false });
		fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
		expect(screen.queryByRole('alertdialog')).toBeNull();
		expect(onOpenChange).not.toHaveBeenCalled();
	});

	it('the words can be given (another language)', () => {
		const onOpenChange = vi.fn();
		render(
			<Dialog title="Éditer" open onOpenChange={onOpenChange} dirty discardPrompt="Abandonner les changements ?" keepEditingLabel="Continuer" discardLabel="Abandonner">
				<input aria-label="Nom" />
			</Dialog>,
		);
		fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
		expect(screen.getByRole('alertdialog', { name: 'Abandonner les changements ?' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Continuer' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Abandonner' })).toBeInTheDocument();
	});
});
