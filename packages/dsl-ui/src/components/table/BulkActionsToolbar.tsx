import { X } from 'lucide-react';
import React from 'react';
import ReactDOM from 'react-dom';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { ButtonContext, useProvideButtonContext } from '../controls/buttons/buttonContext.js';
import { Button } from '../controls/buttons/_Button.js';
import { IconButton } from '../controls/buttons/IconButton.js';

export interface BulkActionsToolbarProps {
	selectedCount: number;
	onClearSelection: () => void;
	/**
	 * The actions: one primary button and quiet ones (each with an icon and a label). A disabled action carries its reason with
	 * the button's `disabledReason` (shown as a tooltip).
	 * @slot tag:button, tag:action-bar-item
	 */
	children?: React.ReactNode;
	/**
	 * Floating pill instead of the inline bar: portaled to the page, fixed at the bottom of the content area, shown only while
	 * at least `minSelected` items are selected (nothing is rendered otherwise). Default false: the inline bar, unchanged.
	 * The count is announced politely (role="status") when it changes, and Escape with the focus inside the pill clears the selection.
	 */
	floating?: boolean;
	/** Floating only: the count from which the pill appears. Default 1 (a bulk action on a single item is often just the item's own action; 2 hides the pill for one). */
	minSelected?: number;
	/** Floating only: the room, in rem, left free on the start (left) side, for an app shell menu; the pill is centred in what remains. Default 0. */
	insetStart?: number;
	/**
	 * Floating only: name of a CSS custom property (starts with `--`, for example `--bulk-bar-reserve`) set on the document root to
	 * the height of the pill in px while it shows (and updated when it resizes), and removed when it hides or unmounts. Another pane
	 * can use it to keep its content above the pill: `padding-bottom: var(--bulk-bar-reserve, 0px)`.
	 */
	reserveVariable?: string;
}

// @formatter:off
// A strip over the content area (from the inset to the right edge) that centres the pill and lets the clicks through; the pill takes them back.
// z-40: above the content stickies (z-10) and the shell bar (z-30), below the dialogs, drawers, popovers and tooltips (z-50), so a
// tooltip of an action opens above the pill. `--floating-bottom-offset` (the A/B dock) lifts it, as for the DataTable batch bar.
const FLOATING_FRAME_CLASS = 'pointer-events-none fixed right-0 bottom-[calc(1.5rem+var(--floating-bottom-offset,0px))] z-40 flex justify-center px-2 sm:px-4';
const FLOATING_PILL_CLASS = 'pointer-events-auto flex max-w-full items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 shadow-lg';
// @formatter:on

/**
 * @registryCategory atomic
 * @registryTags table bulk actions selection toolbar
 */
export function BulkActionsToolbar({
	selectedCount,
	onClearSelection,
	children,
	floating = false,
	minSelected = 1,
	insetStart = 0,
	reserveVariable,
}: BulkActionsToolbarProps) {
	const pillRef = React.useRef<HTMLDivElement>(null);
	const buttonContext = useProvideButtonContext({ size: 'sm', lockSize: true, owner: 'BulkActionsToolbar' });
	const visible = selectedCount > 0;
	const shown = floating && selectedCount >= Math.max(minSelected, 1);
	const validReserve = floating && reserveVariable !== undefined && reserveVariable.startsWith('--') ? reserveVariable : undefined;

	if (reserveVariable !== undefined) {
		if (!floating) {
			reportAuthoringMistake(`[BulkActionsToolbar] reserveVariable "${reserveVariable}" without \`floating\`: only the floating pill publishes its height, so nothing is set. Add floating: true, or remove reserveVariable.`);
		} else if (!reserveVariable.startsWith('--')) {
			reportAuthoringMistake(`[BulkActionsToolbar] reserveVariable "${reserveVariable}" is not a CSS custom property name: it must start with "--" (for example "--bulk-bar-reserve"). Nothing is set.`);
		}
	}

	// The height of the pill, published for the panes that must stay above it; removed as soon as the pill is gone.
	React.useEffect(() => {
		const pill = pillRef.current;
		if (!shown || !validReserve || !pill) {
			return;
		}
		const root = document.documentElement;
		const measure = (): void => root.style.setProperty(validReserve, `${Math.ceil(pill.getBoundingClientRect().height)}px`);
		measure();
		// jsdom and very old engines have no ResizeObserver: the height is then measured once.
		const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
		observer?.observe(pill);
		return () => {
			observer?.disconnect();
			root.style.removeProperty(validReserve);
		};
	}, [shown, validReserve]);

	if (floating) {
		if (!shown || typeof document === 'undefined') {
			return null;
		}
		const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
			// An Escape already used by something inside (a tooltip, a menu) is not ours.
			if (event.key === 'Escape' && !event.defaultPrevented) {
				event.preventDefault();
				onClearSelection();
			}
		};
		return ReactDOM.createPortal(
			<div className={FLOATING_FRAME_CLASS} style={{ left: `${insetStart}rem` }}>
				<div
					ref={pillRef}
					role="toolbar"
					aria-label="Bulk actions"
					data-testid="bulk-actions-toolbar"
					className={FLOATING_PILL_CLASS}
					onKeyDown={onKeyDown}
				>
					{/* Re-rendering with the same count leaves this text untouched, so a screen reader announces the count only when it changes. */}
					<span role="status" className="whitespace-nowrap px-1 text-sm font-medium tabular-nums text-content">
						{selectedCount} selected
					</span>
					<IconButton
						type="button"
						icon={<X className="h-3.5 w-3.5" aria-hidden="true" />}
						aria-label="Clear selection"
						data-testid="bulk-actions-clear"
						onClick={onClearSelection}
					/>
					<ButtonContext.Provider value={buttonContext}>{children}</ButtonContext.Provider>
				</div>
			</div>,
			document.body
		);
	}

	return (
		<div
			role="toolbar"
			aria-label="Bulk actions"
			aria-hidden={visible ? undefined : 'true'}
			// Hidden but still in the DOM (for the transition): inert keeps its buttons out of the tab order, so an
			// aria-hidden region never holds focusable controls.
			inert={visible ? undefined : true}
			data-testid="bulk-actions-toolbar"
			className={[
				'flex items-center gap-3 px-3 py-2',
				'bg-primary-light border-b border-primary',
				'transition-all duration-200 ease-in-out overflow-hidden',
				visible ? 'max-h-16 opacity-100 pointer-events-auto' : 'max-h-0 opacity-0 pointer-events-none',
			].join(' ')}
		>
			<span className="text-sm font-medium tabular-nums text-primary">
				{selectedCount} item{selectedCount !== 1 ? 's' : ''} selected
			</span>
			<Button
				type="button"
				variant="ghost"
				size="sm"
				onClick={onClearSelection}
				aria-label="Clear selection"
				data-testid="bulk-actions-clear"
			>
				<X className="h-3.5 w-3.5" aria-hidden="true" />
				Clear
			</Button>
			{children}
		</div>
	);
}
