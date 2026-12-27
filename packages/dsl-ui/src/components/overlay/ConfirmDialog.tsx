import React, { useId } from 'react';
import { Banner } from '../display/feedback/Banner.js';
import { Button } from '../controls/buttons/_Button.js';
import { Dialog } from './Dialog.js';

export interface ConfirmDialogProps {
	open: boolean;
	/** Called with `false` when the user cancels or dismisses the dialog (Cancel, Escape, the backdrop, the close control). Never called while `busy`. */
	onOpenChange: (open: boolean) => void;
	title: string;
	/** @slot tag:content */
	message: React.ReactNode;
	confirmLabel?: string;
	confirmVariant?: 'danger' | 'primary';
	onConfirm: () => void;
	/**
	 * The confirmed request is running. The confirm button shows the wait (it is off, `aria-busy`), Cancel is off, and the dialog cannot be
	 * dismissed: Escape, a click on the backdrop and the close control do nothing until it is `false` again. The dialog never closes by itself:
	 * the caller closes it (`open: false`) on success, or keeps it open with an `error`. Default false.
	 */
	busy?: boolean;
	/**
	 * Why the confirmed request failed, shown in the open dialog above the buttons as an alert. The dialog stays open so the user can retry;
	 * pass `undefined` (or an empty string) to clear it, typically when the retry starts. Default none.
	 */
	error?: string;
	/**
	 * Called when the user cancels or dismisses the dialog (Cancel, Escape, the backdrop, the close control), together with `onOpenChange(false)`.
	 * Not called by the confirm button, nor while `busy`. Code-only: a callback is not a DSL key.
	 */
	onCancel?: () => void;
	/**
	 * Which button takes the focus when the dialog opens. Default `cancel` when `confirmVariant` is `danger` (a destructive confirmation is
	 * never one Enter away), otherwise the first control of the dialog.
	 */
	initialFocus?: 'confirm' | 'cancel';
}

/**
 * A question to confirm, then an action. For a request that takes time and can fail, keep it open while it runs (`busy`), show the failure
 * (`error`) and let the user retry or cancel.
 *
 * @registryCategory composite
 * @registryTags dialog modal overlay
 */
export function ConfirmDialog({
	open,
	onOpenChange,
	title,
	message,
	confirmLabel = 'Confirm',
	confirmVariant = 'danger',
	onConfirm,
	busy = false,
	error,
	onCancel,
	initialFocus,
}: ConfirmDialogProps) {
	const messageId = useId();
	// A destructive confirmation must not be one Enter away; otherwise the dialog keeps its own first-control rule.
	const focusTarget = initialFocus ?? (confirmVariant === 'danger' ? 'cancel' : undefined);

	// Every way the user says "no" (Cancel, Escape, the backdrop, the close control) ends here, so onCancel sees them all.
	function handleOpenChange(next: boolean) {
		if (!next) {
			onCancel?.();
		}
		onOpenChange(next);
	}

	return (
		<Dialog
			title={title}
			size="sm"
			open={open}
			onOpenChange={handleOpenChange}
			dismissible={!busy}
			descriptionId={messageId}
			actions={
				<>
					<Button
						variant="secondary"
						onClick={() => handleOpenChange(false)}
						disabled={busy}
						disabledReason={busy ? 'Not available while the request runs' : undefined}
						data-autofocus={focusTarget === 'cancel' ? '' : undefined}
					>
						Cancel
					</Button>
					<Button variant={confirmVariant} onClick={onConfirm} loading={busy} data-autofocus={focusTarget === 'confirm' ? '' : undefined}>
						{confirmLabel}
					</Button>
				</>
			}
		>
			{/* A div, not a p: the message is a ReactNode and may hold a list or paragraphs, which a p cannot contain. */}
			<div id={messageId} className="text-sm text-muted">
				{message}
			</div>
			{error ? (
				<div className="mt-3">
					<Banner variant="danger">{error}</Banner>
				</div>
			) : null}
		</Dialog>
	);
}
