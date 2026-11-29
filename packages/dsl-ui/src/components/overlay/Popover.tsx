import * as RadixPopover from '@radix-ui/react-popover';
import React, { useRef, useState } from 'react';

import { reportAuthoringMistake, reportAuthoringMistakeByKey } from '@dsl-ui/utils/devDiagnostics.js';
import { usePopupTrigger } from './usePopupTrigger.js';

export interface PopoverProps {
	/** Element that opens/closes the popover */
	trigger: React.ReactNode;
	/** Interactive content rendered inside the panel */
	children: React.ReactNode;
	side?: 'top' | 'right' | 'bottom' | 'left';
	align?: 'start' | 'center' | 'end';
	/** Controlled open state */
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	className?: string;
	/**
	 * CSS selector of the element inside the panel that takes the focus when it opens (the first match), instead of the first focusable one. A selector
	 * that matches nothing is reported and the default focus applies.
	 */
	focusOnOpen?: string;
	/** Accessible name of the panel (it is a dialog): what it shows, e.g. "Key shortcuts". Missing: reported once, and the dialog is unnamed for a screen reader. */
	ariaLabel?: string;
	/** Pads the panel (p-4). `false` for a panel whose content brings its own spacing (a list of rows that touch the edges). Default true. */
	padded?: boolean;
}

/**
 * @registryCategory disposition
 * @registryTags popover overlay panel interactive
 */
export function Popover({
	trigger,
	children,
	side = 'bottom',
	align = 'start',
	open: controlledOpen,
	onOpenChange,
	className,
	focusOnOpen,
	padded = true,
	ariaLabel,
}: PopoverProps) {
	if (ariaLabel === undefined || ariaLabel.trim() === '') {
		reportAuthoringMistakeByKey('Popover.ariaLabel', () => 'Popover needs an `ariaLabel` (the accessible name of its dialog, for example "Key shortcuts"): the panel has no name for a screen reader.');
	}
	const contentRef = useRef<HTMLDivElement>(null);
	const isControlled = controlledOpen !== undefined;
	const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
	const isOpen = isControlled ? controlledOpen : uncontrolledOpen;
	const popupTrigger = usePopupTrigger(isOpen, 'dialog');

	function handleOpenChange(next: boolean) {
		if (!isControlled) {
			setUncontrolledOpen(next);
		}
		onOpenChange?.(next);
	}

	return (
		<RadixPopover.Root open={isOpen} onOpenChange={handleOpenChange}>
			<RadixPopover.Trigger asChild>
				{/* Radix anchors the panel to this element's rect; `display: contents` has no box and pinned it to the page origin. */}
				<span ref={popupTrigger.ref} style={{ display: 'inline-flex' }}>{trigger}</span>
			</RadixPopover.Trigger>
			<RadixPopover.Portal>
				<RadixPopover.Content
					role="dialog"
					aria-label={ariaLabel}
					side={side}
					align={align}
					sideOffset={8}
					ref={contentRef}
					onOpenAutoFocus={event => {
						if (focusOnOpen === undefined) {
							return;
						}
						let target: HTMLElement | null = null;
						try {
							target = contentRef.current?.querySelector<HTMLElement>(focusOnOpen) ?? null;
						} catch {
							// An invalid selector throws a SyntaxError: same report as no match.
						}
						if (target === null) {
							reportAuthoringMistake(`[Popover] focusOnOpen "${focusOnOpen}" matches nothing in the panel (or is not a valid selector): the default focus applies.`);
							return;
						}
						event.preventDefault();
						target.focus();
					}}
					onCloseAutoFocus={popupTrigger.onCloseAutoFocus}
					className={[
						'z-50 rounded-lg border border-border bg-surface shadow-lg outline-none',
						padded ? 'p-4' : undefined,
						className,
					]
						.filter(Boolean)
						.join(' ')}
					data-testid="popover-content"
				>
					{children}
					<RadixPopover.Arrow className="fill-border" />
				</RadixPopover.Content>
			</RadixPopover.Portal>
		</RadixPopover.Root>
	);
}
