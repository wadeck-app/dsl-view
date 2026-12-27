import * as RadixDialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';

import { focusInitialIn } from '@dsl-ui/utils/dom/focusTrap.js';

import { Button } from '../controls/buttons/_Button.js';
import { classFor } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';
import { ModalBackdrop } from './ModalBackdrop.js';
import { handleModalEscape } from './modalEscape.js';
import { useOpenerFocus } from './useOpenerFocus.js';

export const DrawerCloseContext = createContext<(() => void) | null>(null);

export function useDrawerClose(): (() => void) | null {
	return useContext(DrawerCloseContext);
}

export interface DrawerProps {
	open: boolean;
	onClose: () => void;
	side?: 'left' | 'right' | 'bottom';
	title?: string;
	footer?: React.ReactNode;
	children: React.ReactNode;
	size?: 'sm' | 'md' | 'lg';
	hideCloseButton?: boolean;
}

// @formatter:off
const SIDE_WIDTH_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
	sm: 'w-64',
	md: 'w-96',
	lg: 'w-[32rem]',
};

const SIDE_HEIGHT_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
	sm: 'h-48',
	md: 'h-96',
	lg: 'h-[32rem]',
};
// @formatter:on

function getPanelPositionClasses(side: 'left' | 'right' | 'bottom', size: 'sm' | 'md' | 'lg'): string {
	if (side === 'right') {
		return `top-0 right-0 h-full ${classFor('Drawer', 'size', size, SIDE_WIDTH_CLASSES, 'md')}`;
	}
	if (side === 'left') {
		return `top-0 left-0 h-full ${classFor('Drawer', 'size', size, SIDE_WIDTH_CLASSES, 'md')}`;
	}
	// bottom
	return `bottom-0 left-0 right-0 ${classFor('Drawer', 'size', size, SIDE_HEIGHT_CLASSES, 'md')}`;
}

const HEADER_CLASS = 'flex items-center justify-between border-b border-border px-4 py-2.5 flex-shrink-0';
const FOOTER_CLASS = 'flex items-center justify-end gap-3 border-t border-border px-4 py-3 flex-shrink-0';

// Matches the `duration-300` of the panel and the backdrop: the Radix tree stays mounted that long after `open` turns false, so the panel slides out.
const EXIT_MS = 300;

function getTranslateClass(side: 'left' | 'right' | 'bottom', slidIn: boolean): string {
	if (slidIn) {
		return 'translate-x-0 translate-y-0';
	}
	if (side === 'right') {
		return 'translate-x-full';
	}
	if (side === 'left') {
		return '-translate-x-full';
	}
	// bottom
	return 'translate-y-full';
}

/**
 * @registryCategory disposition
 * @registryTags drawer panel overlay slide
 */
export function Drawer({
	open,
	onClose,
	side = 'right',
	title,
	footer,
	children,
	size = 'md',
	hideCloseButton = false,
}: DrawerProps) {
	const contentRef = useRef<HTMLDivElement>(null);
	const restoreOpenerFocus = useOpenerFocus(open);

	// A CSS transition needs the element to exist before the class that moves it changes, and Radix removes a closed dialog at once: the tree
	// stays mounted for the slide-out (`mounted`), and a freshly opened panel waits one frame at its off-screen position before sliding in (`slidIn`).
	const [mounted, setMounted] = useState(open);
	const [slidIn, setSlidIn] = useState(open);
	if (open && !mounted) {
		setMounted(true);
	}
	useEffect(() => {
		if (open) {
			const frame = requestAnimationFrame(() => setSlidIn(true));
			return () => cancelAnimationFrame(frame);
		}
		setSlidIn(false);
		// Focus goes back as soon as the panel starts leaving, not when it is gone.
		restoreOpenerFocus();
		const timer = setTimeout(() => setMounted(false), EXIT_MS);
		return () => clearTimeout(timer);
	}, [open, restoreOpenerFocus]);

	const isVisible = open && slidIn;
	const translateClass = getTranslateClass(side, isVisible);
	const positionClasses = getPanelPositionClasses(side, size);

	if (!mounted) {
		return null;
	}

	return (
		<RadixDialog.Root
			open={open}
			onOpenChange={next => {
				if (!next && open) {
					onClose();
				}
			}}
		>
			{/* Mounted while it slides out, although Radix considers it closed */}
			<RadixDialog.Portal forceMount>
				{/* Backdrop. Closed (sliding out), it must not catch presses: `inert` */}
				<ModalBackdrop
					locked={open}
					inert={!open}
					className={[
						'fixed inset-0 z-40 bg-black/50 transition-opacity duration-300',
						isVisible ? 'opacity-100' : 'opacity-0',
					].join(' ')}
					data-testid="drawer-backdrop"
				/>

				<RadixDialog.Content
					ref={contentRef}
					aria-modal="true"
					aria-describedby={undefined}
					aria-label={!title ? 'Drawer' : undefined}
					// Sliding out, the panel stays mounted: inert keeps it out of the tab order and the accessibility tree.
					inert={!open}
					className={[
						'fixed z-50 flex flex-col bg-surface shadow-2xl focus:outline-none',
						'transition-transform duration-300 ease-in-out',
						positionClasses,
						translateClass,
					].join(' ')}
					data-testid="drawer-panel"
					onOpenAutoFocus={event => {
						event.preventDefault();
						if (contentRef.current) {
							focusInitialIn(contentRef.current);
						}
					}}
					onCloseAutoFocus={event => {
						event.preventDefault();
						// Closed normally, the focus already went back when the panel started leaving; this is the unmount while still open.
						if (open) {
							restoreOpenerFocus();
						}
					}}
					onEscapeKeyDown={event => {
						if (open) {
							handleModalEscape(event, contentRef.current, true);
						}
					}}
					onClick={e => e.stopPropagation()}
				>
					{/* Header */}
					<div className={HEADER_CLASS}>
						{title && (
							<RadixDialog.Title className="text-base font-semibold text-content">{title}</RadixDialog.Title>
						)}
						{!hideCloseButton && (
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								onClick={onClose}
								aria-label="Close drawer"
							>
								<X className="h-4 w-4" aria-hidden="true" />
							</Button>
						)}
					</div>

					{/* Body */}
					<DrawerCloseContext.Provider value={onClose}>
						<div data-modal-body="" className="flex-1 overflow-y-auto px-4 py-4">{children}</div>

						{/* Footer */}
						{footer && (
							<div className={FOOTER_CLASS}>
								{footer}
							</div>
						)}
					</DrawerCloseContext.Provider>
				</RadixDialog.Content>
			</RadixDialog.Portal>
		</RadixDialog.Root>
	);
}
