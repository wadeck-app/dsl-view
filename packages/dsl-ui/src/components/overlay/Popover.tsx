import * as RadixPopover from '@radix-ui/react-popover';
import React, { useRef, useState } from 'react';

import { reportAuthoringMistake, reportAuthoringMistakeByKey } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { usePopupTrigger } from './usePopupTrigger.js';

export interface PopoverProps {
	/** Element that opens/closes the popover. Omitted when the panel is anchored at a point (`anchorPoint`). */
	trigger?: React.ReactNode;
	/**
	 * Anchors the panel at a point of the page (viewport coordinates, e.g. a click on a row or a menu item) instead of at a trigger: for a panel opened by
	 * something that is not a button of its own. It has no trigger, so `open` is required (the host decides when to show it) and Escape or a click
	 * outside asks to close through `onOpenChange`.
	 */
	anchorPoint?: { x: number; y: number };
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
	/** Pads the panel (p-4); `'sm'` pads with p-2. `false` for a panel whose content brings its own spacing (a list of rows that touch the edges). Default true. */
	padded?: boolean | 'sm';
	/** The width of the panel: `sm` (18rem), `lg` (520px, never wider than the window) or `viewport` (the window less 1rem). Without it the panel takes the width of its content. */
	width?: PopoverWidth;
	/** `screen` keeps the panel under the window height (less 12rem for the bar and the trigger) and scrolls its content. Without it the panel grows with its content. */
	maxHeight?: 'screen';
}

// @formatter:off
const WIDTHS = { sm: 'w-72', lg: 'w-[min(520px,calc(100vw-1.5rem))]', viewport: 'w-[calc(100vw-1rem)]' } as const;
// @formatter:on
export type PopoverWidth = keyof typeof WIDTHS;

/**
 * @registryCategory disposition
 * @registryTags popover overlay panel interactive
 */
export function Popover({
	trigger,
	anchorPoint,
	children,
	side = 'bottom',
	align = 'start',
	open: controlledOpen,
	onOpenChange,
	className,
	focusOnOpen,
	padded = true,
	width,
	maxHeight,
	ariaLabel,
}: PopoverProps) {
	let widthClass: string | undefined;
	if (width !== undefined) {
		if (Object.prototype.hasOwnProperty.call(WIDTHS, width)) {
			widthClass = WIDTHS[width];
		} else {
			reportAuthoringMistake(`[Popover] unknown width "${String(width)}": the panel takes the width of its content. Allowed values: ${Object.keys(WIDTHS).join(', ')}.`);
		}
	}
	if (ariaLabel === undefined || ariaLabel.trim() === '') {
		reportAuthoringMistakeByKey('Popover.ariaLabel', () => 'Popover needs an `ariaLabel` (the accessible name of its dialog, for example "Key shortcuts"): the panel has no name for a screen reader.');
	}
	if (anchorPoint !== undefined && controlledOpen === undefined) {
		reportAuthoringMistakeByKey('Popover.anchorPoint.open', () => '[Popover] anchorPoint without `open`: a panel at a point has no trigger, so nothing could open it. Control it with `open` and `onOpenChange`.');
	}
	if (anchorPoint !== undefined && trigger !== undefined) {
		reportAuthoringMistakeByKey('Popover.anchorPoint.trigger', () => '[Popover] anchorPoint and trigger together: the panel would have two anchors. Keep the trigger, or the point.');
	}
	const contentRef = useRef<HTMLDivElement>(null);
	// A virtual element Radix measures: a zero-size box at the point.
	const pointRef = useRef<{ getBoundingClientRect: () => DOMRect } | null>(null);
	pointRef.current = anchorPoint === undefined ? null : { getBoundingClientRect: () => new DOMRect(anchorPoint.x, anchorPoint.y, 0, 0) };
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
			{anchorPoint !== undefined && <RadixPopover.Anchor virtualRef={pointRef} />}
			{trigger !== undefined && (
				<RadixPopover.Trigger asChild>
					{/* Radix anchors the panel to this element's rect; `display: contents` has no box and pinned it to the page origin. */}
					<span ref={popupTrigger.ref} style={{ display: 'inline-flex' }}>{trigger}</span>
				</RadixPopover.Trigger>
			)}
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
						padded === 'sm' ? 'p-2' : padded ? 'p-4' : undefined,
						widthClass,
						maxHeight === 'screen' ? 'max-h-[calc(100vh-12rem)] overflow-y-auto' : undefined,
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
