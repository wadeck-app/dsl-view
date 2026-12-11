import * as RadixDialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import React, { createContext, useContext, useRef, useState } from 'react';

import { focusInitialIn } from '@dsl-ui/utils/focusTrap.js';

import { Button } from '../controls/_Button.js';
import { handleModalEscape } from './modalEscape.js';
import { useOpenerFocus } from './useOpenerFocus.js';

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
}: DialogProps) {
	const isControlled = controlledOpen !== undefined;
	const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
	const isOpen = isControlled ? controlledOpen : uncontrolledOpen;
	const contentRef = useRef<HTMLDivElement>(null);
	const bodyRef = useRef<HTMLDivElement>(null);
	const restoreOpenerFocus = useOpenerFocus(isOpen);

	function setOpen(next: boolean) {
		if (!isControlled) setUncontrolledOpen(next);
		onOpenChange?.(next);
	}

	function handleClose() {
		setOpen(false);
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
			<RadixDialog.Root open={isOpen} onOpenChange={setOpen}>
				<RadixDialog.Portal>
					<RadixDialog.Overlay className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" data-testid="dialog-backdrop">
						<RadixDialog.Content
							ref={contentRef}
							aria-modal="true"
							aria-describedby={descriptionId}
							className={['relative flex max-h-full w-full flex-col rounded-lg bg-surface shadow-xl focus:outline-none', sizeClass].join(' ')}
							// Initial focus: what asks for it (data-autofocus, a field that took it itself), else the first control of the body, else the close button.
							onOpenAutoFocus={event => {
								event.preventDefault();
								if (contentRef.current) focusInitialIn(contentRef.current, bodyRef.current);
							}}
							onCloseAutoFocus={event => {
								event.preventDefault();
								restoreOpenerFocus();
							}}
							onEscapeKeyDown={event => handleModalEscape(event, contentRef.current, dismissible)}
							onPointerDownOutside={event => {
								if (!dismissible) event.preventDefault();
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
								<div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-4 text-sm text-content">{children}</div>

								{/* Footer */}
								{actions && <div className={footerBarClass}>{actions}</div>}
							</DialogCloseContext.Provider>
						</RadixDialog.Content>
					</RadixDialog.Overlay>
				</RadixDialog.Portal>
			</RadixDialog.Root>
		</>
	);
}
