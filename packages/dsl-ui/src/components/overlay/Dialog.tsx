import { X } from 'lucide-react';
import React, { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import ReactDOM from 'react-dom';

import { focusInitialIn, trapTab } from '@dsl-ui/utils/focusTrap.js';

import { Button } from '../controls/_Button.js';

export const DialogCloseContext = createContext<(() => void) | null>(null);

export function useDialogClose(): (() => void) | null {
	return useContext(DialogCloseContext);
}

export interface DialogProps {
	/** The accessible name of the dialog, and its heading unless `titleContent` is given. */
	title: string;
	/** Replaces the heading text with richer content (a name in monospace, a status next to it). `title` stays the accessible name. @slot tag:atomic, tag:composite */
	titleContent?: React.ReactNode;
	/** @slot tag:button */
	trigger?: React.ReactNode;
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	/** @slot tag:atomic, tag:composite, tag:disposition */
	children: React.ReactNode;
	/** @slot tag:action-bar-item */
	actions?: React.ReactNode;
	size?: 'sm' | 'md' | 'lg' | 'xl';
	/**
	 * Escape, a click on the backdrop and the header close button close the dialog. `false` locks it while an operation runs: none of them
	 * does anything and the close button is off with its reason. Buttons you put in the body or in `actions` still close it themselves.
	 * Default true.
	 */
	dismissible?: boolean;
	/**
	 * The `id` of the element in the body that says what the dialog is about (the question of a confirmation). A screen reader reads it after the
	 * title when the dialog opens (`aria-describedby`). Leave it unset when the body is a form or a list with no single sentence to read.
	 */
	descriptionId?: string;
}

// @formatter:off
const headerBarClass = 'flex items-center justify-between border-b border-border px-6 py-4';
const footerBarClass = 'flex items-center justify-end gap-3 border-t border-border px-6 py-4';
// @formatter:on

const SIZE_CLASSES: Record<NonNullable<DialogProps['size']>, string> = {
	sm: 'max-w-sm',
	md: 'max-w-lg',
	lg: 'max-w-2xl',
	xl: 'max-w-4xl',
};

/**
 * @registryCategory disposition
 * @registryTags dialog modal overlay
 */
export function Dialog({
	title,
	titleContent,
	trigger,
	open: controlledOpen,
	onOpenChange,
	children,
	actions,
	size = 'md',
	dismissible = true,
	descriptionId,
}: DialogProps) {
	const isControlled = controlledOpen !== undefined;
	const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
	const isOpen = isControlled ? controlledOpen : uncontrolledOpen;
	const titleId = useId();
	const dialogRef = useRef<HTMLDivElement>(null);
	const bodyRef = useRef<HTMLDivElement>(null);
	const previousFocusRef = useRef<Element | null>(null);
	// Starts false even when the dialog mounts already open (a caller that renders it conditionally): that first render counts as "just opened".
	const isOpenRef = useRef(false);
	// Read while rendering, before the commit: a field with React's `autoFocus` takes the focus during the commit, so by the time
	// an effect runs `activeElement` is already inside the dialog and focus would never go back to the trigger.
	if (isOpen && !isOpenRef.current) {
		previousFocusRef.current = document.activeElement;
	}
	useEffect(() => {
		isOpenRef.current = isOpen;
	}, [isOpen]);

	// Unmounted while still open (the caller stopped rendering it): the open-to-closed effect below never runs, so give the focus back here.
	useEffect(() => {
		return () => {
			if (isOpenRef.current && previousFocusRef.current instanceof HTMLElement && previousFocusRef.current.isConnected) {
				previousFocusRef.current.focus();
			}
		};
	}, []);

	function setOpen(next: boolean) {
		if (!isControlled) setUncontrolledOpen(next);
		onOpenChange?.(next);
	}

	// The key handler is registered once: it must call the latest setOpen (latest onOpenChange and
	// controlled flag), not the one of the first render.
	const setOpenRef = useRef(setOpen);
	useEffect(() => {
		setOpenRef.current = setOpen;
	});

	function handleTriggerClick() {
		setOpen(true);
	}

	function handleClose() {
		setOpen(false);
	}

	// The key handler is registered once, like setOpen: it reads the latest value from a ref.
	const dismissibleRef = useRef(dismissible);
	dismissibleRef.current = dismissible;

	// Where the last press started: a press that began inside the dialog (selecting text) and ends on the backdrop must not close it. Null: no press seen (a keyboard-synthesised click), the click alone decides.
	const pressStartedOnBackdropRef = useRef<boolean | null>(null);

	function handleBackdropPointerDown(e: React.PointerEvent<HTMLDivElement>) {
		pressStartedOnBackdropRef.current = e.target === e.currentTarget;
	}

	function handleBackdropClick(e: React.MouseEvent<HTMLDivElement>) {
		const startedOnBackdrop = pressStartedOnBackdropRef.current !== false;
		pressStartedOnBackdropRef.current = null;
		if (e.target === e.currentTarget && startedOnBackdrop && dismissible) handleClose();
	}

	// ESC key handler - uses refs so the stable callback never re-registers the DOM listener
	const handleKeyDown = useCallback((e: KeyboardEvent) => {
		if (!isOpenRef.current) return;
		if (e.key === 'Escape') {
			// A target outside the dialog (a popover portaled elsewhere) has its own Escape: leave it alone. No target element (the document, the body) is the dialog's.
			const target = e.target;
			const dialog = dialogRef.current;
			if (target instanceof Node && dialog && target !== document && target !== document.body && target !== document.documentElement && !dialog.contains(target)) {
				return;
			}
			// Capture phase: the dialog is modal, so a page shortcut on Escape (close the selected item) must not also fire.
			e.stopPropagation();
			e.preventDefault();
			if (dismissibleRef.current) {
				setOpenRef.current(false);
			}
			return;
		}
		if (e.key === 'Tab') {
			const dialog = dialogRef.current;
			if (!dialog) return;
			trapTab(dialog, e);
		}
	}, []);

	useEffect(() => {
		document.addEventListener('keydown', handleKeyDown, true);
		return () => document.removeEventListener('keydown', handleKeyDown, true);
	}, [handleKeyDown]);

	// Focus management: trap focus when open, restore when closed
	useEffect(() => {
		if (isOpen) {
			// Focus what asks for it (data-autofocus, a field that took it itself), else the first focusable element inside the dialog
			requestAnimationFrame(() => {
				const dialog = dialogRef.current;
				if (!dialog) return;
				focusInitialIn(dialog, bodyRef.current);
			});
		} else {
			// Restore focus to the element that was focused before opening
			if (previousFocusRef.current instanceof HTMLElement) {
				previousFocusRef.current.focus();
			}
		}
	}, [isOpen]);

	const sizeClass = SIZE_CLASSES[size] ?? SIZE_CLASSES['md'];

	const modal = isOpen
		? ReactDOM.createPortal(
				<div
					className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
					onPointerDown={handleBackdropPointerDown}
					onClick={handleBackdropClick}
					data-testid="dialog-backdrop"
				>
					<div
						ref={dialogRef}
						role="dialog"
						aria-modal="true"
						// Programmatic focus target when the dialog has nothing focusable: Tab then stays on it.
						tabIndex={-1}
						aria-labelledby={titleId}
						aria-describedby={descriptionId}
						className={['relative flex max-h-full w-full flex-col rounded-lg bg-surface shadow-xl focus:outline-none', sizeClass].join(
							' '
						)}
						onClick={e => e.stopPropagation()}
					>
						{/* Header */}
						<div className={headerBarClass}>
							<h2 id={titleId} className="text-base font-semibold text-content">
								{titleContent ?? title}
							</h2>
							<Button
								type="button"
								variant="ghost"
								size="sm"
								onClick={handleClose}
								aria-label="Close dialog"
								disabled={!dismissible}
								disabledReason={dismissible ? undefined : 'Not available while the operation runs'}
							>
								<X className="h-3.5 w-3.5" aria-hidden="true" />
							</Button>
						</div>

						{/* Body and footer share the close context so action buttons can call handleClose */}
						<DialogCloseContext.Provider value={handleClose}>
							{/* Body */}
							<div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto px-6 py-4 text-sm text-content">{children}</div>

							{/* Footer */}
							{actions && (
								<div className={footerBarClass}>
									{actions}
								</div>
							)}
						</DialogCloseContext.Provider>
					</div>
				</div>,
				document.body
			)
		: null;

	return (
		<>
			{trigger && (
				<span onClick={handleTriggerClick} style={{ display: 'contents' }}>
					{trigger}
				</span>
			)}
			{modal}
		</>
	);
}
