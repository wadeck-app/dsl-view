import * as RadixDialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

import { focusInitialIn } from '@dsl-ui/utils/dom/focusTrap.js';
import { booleanOf, textOf } from '@dsl-ui/utils/stack/stackSemantics.js';

import { Button } from '../controls/buttons/_Button.js';
import { ModalBackdrop } from './ModalBackdrop.js';
import { handleModalEscape } from './modalEscape.js';
import { useOpenerFocus } from './useOpenerFocus.js';

export const DialogCloseContext = createContext<(() => void) | null>(null);

export function useDialogClose(): (() => void) | null {
	return useContext(DialogCloseContext);
}

/** What a control inside a Dialog needs to leave it the way the person does: the guard-aware request and whether the dialog is locked. */
export interface DialogRequestClose {
	/** Asks to close as Escape, the backdrop and the header close button do: a dirty dialog asks "Discard changes?" first. Does nothing while locked. */
	requestClose: () => void;
	/** `false`: the dialog is locked (`dismissible: false`) and every way out the person has is off. */
	dismissible: boolean;
}

export const DialogRequestCloseContext = createContext<DialogRequestClose | null>(null);

/** The guard-aware close request of the enclosing Dialog, or null outside one. `useDialogClose` closes at once, without asking. */
export function useDialogRequestClose(): DialogRequestClose | null {
	return useContext(DialogRequestCloseContext);
}

/** Why the ways out of a locked dialog are off (the header close button and DialogCancel say the same). */
export const DIALOG_LOCKED_REASON = 'Not available while the operation runs';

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
	/**
	 * The form in the body has unsaved changes. Escape, a click on the backdrop and the header close button then ask first, inside the dialog:
	 * "Discard changes?" with "Keep editing" (the focus) and "Discard". A button of the dialog that closes it itself (Save) is not asked about.
	 * `dismissible: false` still locks everything. @default false
	 */
	dirty?: boolean;
	/** The question shown when a dirty dialog is dismissed. @default 'Discard changes?' */
	discardPrompt?: string;
	/** The button that goes back to the form. @default 'Keep editing' */
	keepEditingLabel?: string;
	/** The button that closes the dialog and drops the changes. @default 'Discard' */
	discardLabel?: string;
	/**
	 * Below the sm breakpoint (640px) the panel fills the screen: full height and width, square corners, no margin around it. From sm up it is
	 * the usual centred panel. For a long form that is cramped in a small panel on a phone. @default false
	 */
	phoneFullScreen?: boolean;
	/**
	 * An error text pinned in a danger strip between the body and the footer: outside the scroll area, so it stays visible however far the body
	 * is scrolled (role="alert", announced when it appears). Unset or empty: nothing is drawn.
	 */
	alert?: string;
}

// @formatter:off
const headerBarClass = 'flex items-center justify-between border-b border-border px-4 py-2.5';
const footerBarClass = 'flex flex-wrap items-center justify-end gap-3 border-t border-border px-4 py-3';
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
	dirty = false,
	discardPrompt = 'Discard changes?',
	keepEditingLabel = 'Keep editing',
	discardLabel = 'Discard',
	phoneFullScreen: phoneFullScreenProp,
	alert: alertProp,
}: DialogProps) {
	const phoneFullScreen = booleanOf('Dialog', 'phoneFullScreen', phoneFullScreenProp, 'the panel keeps its usual size.') === true;
	const alertText = textOf('Dialog', 'alert', alertProp);
	const isControlled = controlledOpen !== undefined;
	const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
	const isOpen = isControlled ? controlledOpen : uncontrolledOpen;
	const contentRef = useRef<HTMLDivElement>(null);
	const bodyRef = useRef<HTMLDivElement>(null);
	const restoreOpenerFocus = useOpenerFocus(isOpen);

	function setOpen(next: boolean) {
		if (!isControlled) {
			setUncontrolledOpen(next);
		}
		onOpenChange?.(next);
	}

	const [asking, setAsking] = useState(false);
	const discardBarRef = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (!isOpen) {
			setAsking(false);
		}
	}, [isOpen]);
	useEffect(() => {
		if (asking) {
			discardBarRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
		}
	}, [asking]);

	// A button that closes the dialog itself (Save) is a decision already made: it never asks.
	function handleClose() {
		setOpen(false);
	}

	// What the person does to leave (Escape, the backdrop, the close button): with unsaved changes it asks first.
	function handleDismiss() {
		if (dirty && dismissible) {
			setAsking(true);
			return;
		}
		setOpen(false);
	}

	// The same request for the buttons of the dialog (DialogCancel); a locked dialog refuses it like Escape does.
	function requestClose() {
		if (dismissible) {
			handleDismiss();
		}
	}

	const sizeClass = SIZE_CLASSES[size] ?? SIZE_CLASSES['md'];

	// Radix owns the focus trap, the aria-hidden of the rest of the page, the scroll lock, the Escape layer stack and the outside press
	// (a press that starts inside never dismisses; one that starts on the backdrop does).
	return (
		<>
			{trigger && (
				<span onClick={() => setOpen(true)} style={{ display: 'contents' }}>
					{trigger}
				</span>
			)}
			<RadixDialog.Root open={isOpen} onOpenChange={next => (next ? setOpen(true) : handleDismiss())}>
				<RadixDialog.Portal>
					<ModalBackdrop className={['fixed inset-0 z-50 flex items-center justify-center bg-black/50', phoneFullScreen ? 'p-0 sm:p-4' : 'p-4'].join(' ')} data-testid="dialog-backdrop">
						<RadixDialog.Content
							ref={contentRef}
							aria-modal="true"
							aria-describedby={descriptionId}
							className={['relative flex max-h-full w-full flex-col bg-surface shadow-xl focus:outline-none', phoneFullScreen ? 'rounded-none sm:rounded-lg max-sm:h-full max-sm:max-w-none' : 'rounded-lg', sizeClass].join(' ')}
							// Initial focus: what asks for it (data-autofocus, a field that took it itself), else the first control of the body, else the close button.
							onOpenAutoFocus={event => {
								event.preventDefault();
								if (contentRef.current) {
									focusInitialIn(contentRef.current, bodyRef.current);
								}
							}}
							onCloseAutoFocus={event => {
								event.preventDefault();
								restoreOpenerFocus();
							}}
							onEscapeKeyDown={event => {
								handleModalEscape(event, contentRef.current, dismissible);
								// The question answers Escape by going back to the form; a dirty form asks instead of closing.
								if (!event.defaultPrevented && asking) {
									event.preventDefault();
									setAsking(false);
								}
							}}
							onPointerDownOutside={event => {
								if (!dismissible) {
									event.preventDefault();
								}
							}}
							// The dialog can sit inside a clickable ancestor in the React tree (the portal keeps React events bubbling).
							onClick={e => e.stopPropagation()}
						>
							{/* Header */}
							<div className={headerBarClass}>
								<RadixDialog.Title className="text-base font-semibold text-content">{titleContent ?? title}</RadixDialog.Title>
								<Button
									type="button"
									variant="ghost"
									size="icon-sm"
									onClick={handleDismiss}
									aria-label="Close dialog"
									disabled={!dismissible}
									disabledReason={dismissible ? undefined : DIALOG_LOCKED_REASON}
								>
									<X className="h-3.5 w-3.5" aria-hidden="true" />
								</Button>
							</div>

							{/* Body and footer share the close context so action buttons can call handleClose */}
							<DialogCloseContext.Provider value={handleClose}>
							<DialogRequestCloseContext.Provider value={{ requestClose, dismissible }}>
								{/* Body */}
								<div ref={bodyRef} data-modal-body="" className="min-h-0 flex-1 overflow-y-auto px-4 py-4 text-sm text-content">{children}</div>

								{/* Outside the scroll area: stays in view however far the body is scrolled */}
								{alertText && <div role="alert" className="border-t border-border bg-danger-bg px-4 py-2 text-sm text-danger">{alertText}</div>}

								{asking && (
									<div ref={discardBarRef} role="alertdialog" aria-label={discardPrompt} className={footerBarClass}>
										<span className="mr-auto text-sm text-content">{discardPrompt}</span>
										<Button type="button" variant="secondary" size="sm" onClick={() => setAsking(false)}>{keepEditingLabel}</Button>
										<Button type="button" variant="danger" size="sm" onClick={handleClose}>{discardLabel}</Button>
									</div>
								)}

								{/* Footer */}
								{actions && <div className={footerBarClass}>{actions}</div>}
							</DialogRequestCloseContext.Provider>
							</DialogCloseContext.Provider>
						</RadixDialog.Content>
					</ModalBackdrop>
				</RadixDialog.Portal>
			</RadixDialog.Root>
		</>
	);
}
