import * as RadixPopover from '@radix-ui/react-popover';
import React, { useId, useRef, useState } from 'react';

import { reportAuthoringError, reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';

import { usePopupTrigger } from './usePopupTrigger.js';

export interface ContextMenuItem {
	label: string;
	icon?: React.ReactNode;
	/** Required for a plain item; ignored (and may be left out) for `separator` and `heading` items. */
	onClick?: () => void;
	disabled?: boolean;
	danger?: boolean;
	/**
	 * When true, renders a horizontal separator line in place of this item.
	 * label and onClick are ignored for separator items.
	 */
	separator?: boolean;
	/**
	 * When true, renders a non-interactive group heading in place of this item: `label` is the group name (a non-empty text, else the entry is
	 * reported and not drawn); onClick is ignored. The items after it, up to the next heading, separator or the end, are drawn inside a
	 * `role="group"` named by the heading. The heading is not a menu item: no focus, no click, skipped by the arrow keys. `icon`, `disabled` and
	 * `danger` are ignored too (reported once). A `separator` wins when both are set.
	 */
	heading?: boolean;
}

export interface ContextMenuProps {
	/** Element that opens/closes the menu (typically an icon button). Required unless `anchorPoint` is set. */
	trigger?: React.ReactNode;
	/**
	 * Opens the menu at this viewport point (a right-click position: `clientX`, `clientY`) instead of next to a `trigger`: the menu is anchored on a
	 * zero-size element with a fixed position. There is no trigger to click, so the host opens it with `open` and `onOpenChange`; without `open` it is reported
	 * and the menu never shows. Giving a `trigger` too is reported and the point wins (the trigger is not drawn). Unset by default: the menu anchors on the trigger.
	 */
	anchorPoint?: { x: number; y: number };
	items: ContextMenuItem[];
	side?: 'top' | 'right' | 'bottom' | 'left';
	align?: 'start' | 'center' | 'end';
	/** Controlled open state */
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
}

// @formatter:off
const itemBaseClass = 'flex w-full items-center gap-2 rounded px-3 py-2 text-sm text-left transition-colors focus:outline-none';
const itemEnabledClass = 'hover:bg-muted-bg focus:bg-muted-bg text-content cursor-pointer';
const itemDangerClass = 'hover:bg-danger/10 focus:bg-danger/10 text-danger cursor-pointer';
const itemDisabledClass = 'opacity-50 cursor-not-allowed text-muted pointer-events-none';
const headingClass = 'px-3 pt-2 pb-1 text-xs font-semibold text-muted cursor-default select-none';
const panelClass = 'z-50 min-w-[10rem] rounded-lg border border-border bg-surface p-1 shadow-lg outline-none';
// @formatter:on

/**
 * @registryCategory disposition
 * @registryTags context-menu dropdown menu kebab overlay
 */
export function ContextMenu({ trigger, anchorPoint, items, side = 'bottom', align = 'start', open: controlledOpen, onOpenChange }: ContextMenuProps) {
	const isControlled = controlledOpen !== undefined;
	const hasPoint = anchorPoint !== undefined && anchorPoint !== null;
	if (hasPoint && (typeof anchorPoint.x !== 'number' || typeof anchorPoint.y !== 'number' || !Number.isFinite(anchorPoint.x) || !Number.isFinite(anchorPoint.y))) {
		reportAuthoringMistake('[ContextMenu] anchorPoint must be { x, y } with two finite numbers (viewport pixels); the menu has no anchor and opens at the page origin.');
	}
	if (hasPoint && trigger !== undefined && trigger !== null) {
		reportAuthoringMistake('[ContextMenu] both `trigger` and `anchorPoint` are set: the point wins, the trigger is not drawn. Remove one of them.');
	}
	if (!hasPoint && (trigger === undefined || trigger === null)) {
		reportAuthoringMistake('[ContextMenu] has neither `trigger` nor `anchorPoint`: nothing opens it and nothing anchors it. Set one of them.');
	}
	if (hasPoint && !isControlled) {
		reportAuthoringMistake('[ContextMenu] `anchorPoint` has no trigger to click: set `open` (and `onOpenChange`) or the menu never shows.');
	}
	const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
	const open = isControlled ? controlledOpen : uncontrolledOpen;
	const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
	const popupTrigger = usePopupTrigger(open, 'menu');

	const headingIdBase = useId();

	// A heading entry is drawn only with a usable label; the others are reported and dropped, as if they were not in the list.
	const isHeading = (item: ContextMenuItem) => !item.separator && item.heading === true;
	const isDrawnHeading = (item: ContextMenuItem) => isHeading(item) && typeof item.label === 'string' && item.label.trim() !== '';
	items.forEach((item, i) => {
		if (!isHeading(item)) {
			return;
		}
		if (!isDrawnHeading(item)) {
			reportAuthoringError(`[ContextMenu] items[${i}] is a heading without a usable label (received ${item.label === null ? 'null' : typeof item.label}): it is not drawn. Set \`label\` to the group name.`);
			return;
		}
		const ignored = (['onClick', 'icon', 'disabled', 'danger'] as const).filter(key => item[key] !== undefined && item[key] !== null && item[key] !== false);
		if (ignored.length > 0) {
			reportAuthoringMistake(`[ContextMenu] heading "${item.label}" ignores ${ignored.join(', ')}: a heading is only a group name. Remove them, or drop \`heading\` to make it an item.`);
		}
	});

	// Indices of items that can receive keyboard focus (not a separator, not a heading, not disabled)
	const focusableIndices = items
		.map((item, i) => (!item.separator && !item.heading && !item.disabled ? i : -1))
		.filter(i => i !== -1);

	// The drawn entries: a heading owns the items after it until the next heading or separator. A dropped heading is skipped.
	type Entry =
		| { kind: 'item'; index: number }
		| { kind: 'separator'; index: number }
		| { kind: 'group'; index: number; members: number[] };
	const entries: Entry[] = [];
	let openGroup: Extract<Entry, { kind: 'group' }> | null = null;
	items.forEach((item, index) => {
		if (item.separator) {
			openGroup = null;
			entries.push({ kind: 'separator', index });
		} else if (isHeading(item)) {
			if (isDrawnHeading(item)) {
				openGroup = { kind: 'group', index, members: [] };
				entries.push(openGroup);
			}
		} else if (openGroup) {
			openGroup.members.push(index);
		} else {
			entries.push({ kind: 'item', index });
		}
	});

	function renderItem(index: number) {
		const item = items[index];
		return (
			<li key={index} role="none">
				{/* violations-suppress: react/no-raw-button the menu item owns its geometry and its roving focus (ArrowUp/Down/Home/End) */}
				<button
					// eslint-disable-next-line react-compiler/react-compiler
					ref={el => {
						itemRefs.current[index] = el;
					}}
					role="menuitem"
					tabIndex={-1}
					disabled={item.disabled}
					onClick={() => handleItemClick(item)}
					data-danger={item.danger ? 'true' : undefined}
					className={[
						itemBaseClass,
						item.disabled
							? itemDisabledClass
							: item.danger
								? itemDangerClass
								: itemEnabledClass,
					].join(' ')}
				>
					{item.icon !== undefined && (
						<span className="inline-flex flex-shrink-0" aria-hidden="true">
							{item.icon}
						</span>
					)}
					<span>{item.label}</span>
				</button>
			</li>
		);
	}

	function handleOpenChange(next: boolean) {
		if (!isControlled) {
			setUncontrolledOpen(next);
		}
		onOpenChange?.(next);
	}

	function handleItemClick(item: ContextMenuItem) {
		if (item.disabled || item.separator || item.heading) {
			return;
		}
		handleOpenChange(false);
		item.onClick?.();
	}

	function handleKeyDown(e: React.KeyboardEvent) {
		const focused = document.activeElement;
		const currentItemIdx = itemRefs.current.findIndex(el => el === focused);
		const posInFocusable = focusableIndices.indexOf(currentItemIdx);

		if (e.key === 'ArrowDown') {
			e.preventDefault();
			const next = focusableIndices[(posInFocusable + 1) % focusableIndices.length];
			itemRefs.current[next]?.focus();
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			// When posInFocusable is -1 (nothing focused), wrap to last item
			const effectivePos = posInFocusable === -1 ? 0 : posInFocusable;
			const prev =
				focusableIndices[
					(effectivePos - 1 + focusableIndices.length) % focusableIndices.length
				];
			itemRefs.current[prev]?.focus();
		} else if (e.key === 'Home') {
			e.preventDefault();
			itemRefs.current[focusableIndices[0]]?.focus();
		} else if (e.key === 'End') {
			e.preventDefault();
			itemRefs.current[focusableIndices[focusableIndices.length - 1]]?.focus();
		}
	}

	return (
		<RadixPopover.Root open={open} onOpenChange={handleOpenChange}>
			{hasPoint ? (
				<RadixPopover.Anchor asChild>
					{/* A zero-size fixed element at the point: the menu opens there, with no trigger. */}
					<span data-context-menu-anchor="" aria-hidden="true" style={{ position: 'fixed', left: anchorPoint.x, top: anchorPoint.y, width: 0, height: 0 }} />
				</RadixPopover.Anchor>
			) : (
				<RadixPopover.Trigger asChild>
					{/* Radix anchors the menu to this element's rect; `display: contents` has no box and pinned it to the page origin. */}
					<span ref={popupTrigger.ref} style={{ display: 'inline-flex' }} aria-haspopup="menu">
						{trigger}
					</span>
				</RadixPopover.Trigger>
			)}
			<RadixPopover.Portal>
				<RadixPopover.Content
					side={side}
					align={align}
					sideOffset={4}
					onKeyDown={handleKeyDown}
					// Radix would focus its Trigger, the wrapper span, which cannot take focus: the user lands on <body>.
					onCloseAutoFocus={popupTrigger.onCloseAutoFocus}
					onOpenAutoFocus={e => {
						e.preventDefault();
						// Focus the first focusable item when the menu opens
						const firstIdx = focusableIndices[0];
						if (firstIdx !== undefined) {
							itemRefs.current[firstIdx]?.focus();
						}
					}}
					className={panelClass}
					data-testid="context-menu-content"
				>
					<ul role="menu" className="flex flex-col">
							{entries.map(entry => {
								if (entry.kind === 'separator') {
									return (
										<li key={entry.index} role="separator" className="my-1 border-t border-border" data-testid="menu-separator" />
									);
								}
								if (entry.kind === 'item') {
									return renderItem(entry.index);
								}
								const headingId = `${headingIdBase}-${entry.index}`;
								return (
									<li key={entry.index} role="none">
										<div id={headingId} className={headingClass} data-testid="menu-heading">
											{items[entry.index].label}
										</div>
										{entry.members.length > 0 && (
											<ul role="group" aria-labelledby={headingId} className="flex flex-col">
												{entry.members.map(renderItem)}
											</ul>
										)}
									</li>
								);
							})}
					</ul>
				</RadixPopover.Content>
			</RadixPopover.Portal>
		</RadixPopover.Root>
	);
}
