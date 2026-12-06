import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { initialsOf } from '../display/initials.js';
import type { ShellItem, ShellLinkProps } from './AppShell.js';
import { ItemBadge, labelWithBadge } from './ShellBadge.js';

// The tab is as tall as the top bar (self-stretch), so the current fill and bar span it from top to bottom.
// Padding, gap and text size animate with the bar (200ms ease-out, like its height); colours keep the same curve.
const TAB_BASE =
	'flex shrink-0 items-center self-stretch whitespace-nowrap transition-[color,background-color,padding,gap,font-size,line-height] duration-200 ease-out motion-reduce:transition-none';
// By density of the bar: normal, small (barOnScroll 'shrink', once scrolled), icons (barOnScroll 'icons', once scrolled).
const TAB_SIZE: Record<TabDensity, string> = { normal: 'gap-1.5 px-4 text-sm', small: 'gap-1 px-2 text-xs', icons: 'gap-1.5 px-3 text-sm' };

// A scrolled bar draws the icons at two thirds of their size (a 24px logo becomes 16px), whatever size the host gave
// them: `zoom` scales layout too and animates, where a width would have to know the icon's natural size.
export const SCROLLED_ICON_SCALE = 2 / 3;
const ICON_BOX = 'inline-flex shrink-0 items-center transition-[zoom] duration-200 ease-out motion-reduce:transition-none';

function TabIcon({ scaled, children }: { scaled: boolean; children: React.ReactNode }): React.ReactElement | null {
	if (children === undefined || children === null || children === false) {
		return null;
	}
	return (
		<span className={ICON_BOX} style={{ zoom: scaled ? SCROLLED_ICON_SCALE : 1 }}>
			{children}
		</span>
	);
}

/** How much of a tab is drawn: all of it, a smaller version, or the icon only (the name stays for assistive technology). */
export type TabDensity = 'normal' | 'small' | 'icons';
// The "rail" look: the current tab has neutral text on a grey fill and a 3px bar under it, inside its bottom edge, in
// --color-primary (the host sets it to the module colour through useRootAccent / AccentScope). No rounded class anywhere
// so the bar is square; the same weight as the other tabs, so a label does not change width when its tab becomes current.
const TAB_CURRENT = 'bg-surface-deeper font-medium text-content shadow-[inset_0_-3px_0_0_var(--color-primary)]';
const TAB_OTHER = 'font-medium text-muted hover:bg-muted-bg hover:text-content';

const MORE_BUTTON =
	'flex h-full shrink-0 items-center gap-1 px-3 text-sm font-medium text-muted transition-colors hover:bg-muted-bg hover:text-content focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';
// Under its own button, right-aligned to it (`PANEL_START` swaps to its left edge when that would leave the window).
const PANEL_END = 'right-0';
const PANEL_START = 'left-0';
const MORE_PANEL = 'absolute top-full z-20 flex max-h-[70vh] w-60 flex-col gap-0.5 overflow-y-auto rounded-md border border-border bg-surface p-1 shadow-md';
const MORE_ITEM = 'flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors';
const MORE_ITEM_CURRENT = 'bg-primary-light font-medium text-primary';
const MORE_ITEM_OTHER = 'text-muted hover:bg-muted-bg hover:text-content';

// With the list to reach the cut tabs, the bar needs no scrollbar (it is 44px tall and a bar under the tabs reads as a defect).
const NO_SCROLLBAR = '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

// Tolerance for sub-pixel layout: a tab cut by less than this still counts as fully visible.
const EDGE_TOLERANCE_PX = 1;

/**
 * Horizontal shift that brings `el` fully inside `nav`'s visible box: 0 when it already is, negative to scroll left,
 * positive to scroll right. If the tab is wider than the box, its left edge wins.
 */
export function scrollDeltaToReveal(navLeft: number, navWidth: number, elLeft: number, elRight: number): number {
	const left = elLeft - navLeft;
	const right = elRight - navLeft;
	if (left < -EDGE_TOLERANCE_PX) {
		return left;
	}
	if (right > navWidth + EDGE_TOLERANCE_PX) {
		return Math.min(right - navWidth, left);
	}
	return 0;
}

/** Ids of the tabs that are not fully visible in the scrollable nav. The nav's children must map 1:1 to `tabs`. */
function measureHiddenIds(nav: HTMLElement, tabs: ShellItem[]): string[] {
	if (nav.children.length !== tabs.length) {
		return [];
	}
	const navRect = nav.getBoundingClientRect();
	const hidden: string[] = [];
	tabs.forEach((tab, index) => {
		const rect = nav.children[index]!.getBoundingClientRect();
		if (scrollDeltaToReveal(navRect.left, nav.clientWidth, rect.left, rect.right) !== 0) {
			hidden.push(tab.id);
		}
	});
	return hidden;
}

export interface ShellTabsProps {
	tabs: ShellItem[];
	tabsLabel: string;
	renderLink: (props: ShellLinkProps) => React.ReactElement;
	/**
	 * Text of the overflow control that lists the tabs cut off by the bar. Opt-in, like `skipLabel`: the text is the
	 * host's (language), so without it no control is rendered and the cut-off tabs stay reachable by scrolling only.
	 */
	moreLabel?: string;
	/** Default `normal`. */
	density?: TabDensity;
}

/**
 * The top bar's tabs. They scroll instead of wrapping; the current tab is brought into view, and with `moreLabel` a
 * disclosure lists the tabs that are cut off.
 */
export function ShellTabs({ tabs, tabsLabel, renderLink, moreLabel, density = 'normal' }: ShellTabsProps): React.ReactElement {
	const navRef = useRef<HTMLElement>(null);
	const moreRef = useRef<HTMLDivElement>(null);
	const buttonRef = useRef<HTMLButtonElement>(null);
	const panelId = useId();
	const [hiddenIds, setHiddenIds] = useState<string[]>([]);
	const [open, setOpen] = useState(false);
	// Right-aligned to the button leaves the window on the left (a button near the left edge): align to its left edge instead.
	const [panelAtStart, setPanelAtStart] = useState(false);
	const panelRef = useRef<HTMLElement>(null);
	const currentId = tabs.find((tab) => tab.current)?.id;

	// Read through a ref so that a host re-creating the tabs array on each render does not re-run the effects below.
	const tabsRef = useRef(tabs);
	tabsRef.current = tabs;

	const measure = useCallback(() => {
		const nav = navRef.current;
		if (!nav) {
			return;
		}
		const next = measureHiddenIds(nav, tabsRef.current);
		setHiddenIds((prev) => (prev.join('\u0000') === next.join('\u0000') ? prev : next));
	}, []);

	// Scroll the nav itself (never the page): the current tab must not stay cut off at an edge. Instant, so there is
	// no motion to disable for prefers-reduced-motion.
	const revealCurrent = useCallback(() => {
		const nav = navRef.current;
		const items = tabsRef.current;
		const index = items.findIndex((tab) => tab.current);
		const el = nav && index >= 0 && nav.children.length === items.length ? nav.children[index] : undefined;
		if (nav && el) {
			const navRect = nav.getBoundingClientRect();
			const rect = el.getBoundingClientRect();
			nav.scrollLeft += scrollDeltaToReveal(navRect.left, nav.clientWidth, rect.left, rect.right);
		}
	}, []);

	useLayoutEffect(() => {
		revealCurrent();
		measure();
	}, [currentId, tabs.length, revealCurrent, measure]);

	useEffect(() => {
		const nav = navRef.current;
		if (!nav) {
			return;
		}
		nav.addEventListener('scroll', measure, { passive: true });
		// The nav's own box changes when the window resizes and when the overflow control appears or disappears next
		// to it: the current tab may be cut off again, so reveal it again before measuring.
		const onResize = () => {
			revealCurrent();
			measure();
		};
		const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(onResize);
		observer?.observe(nav);
		measure();
		return () => {
			nav.removeEventListener('scroll', measure);
			observer?.disconnect();
		};
	}, [measure, revealCurrent]);

	// Measured as soon as the panel is open, before paint: it is right-aligned first, and moves only if that cuts it off.
	useLayoutEffect(() => {
		if (!open) {
			setPanelAtStart(false);
			return;
		}
		const panel = panelRef.current;
		if (panel && panel.getBoundingClientRect().left < 0) {
			setPanelAtStart(true);
		}
	}, [open]);

	// Close on Escape (focus returns to the button) and on a press outside the control.
	useEffect(() => {
		if (!open) {
			return;
		}
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				setOpen(false);
				buttonRef.current?.focus();
			}
		};
		const onPointerDown = (event: PointerEvent) => {
			if (moreRef.current && !moreRef.current.contains(event.target as Node)) {
				setOpen(false);
			}
		};
		document.addEventListener('keydown', onKeyDown);
		document.addEventListener('pointerdown', onPointerDown);
		return () => {
			document.removeEventListener('keydown', onKeyDown);
			document.removeEventListener('pointerdown', onPointerDown);
		};
	}, [open]);

	const hiddenTabs = tabs.filter((tab) => hiddenIds.includes(tab.id));
	const showMore = moreLabel !== undefined && hiddenTabs.length > 0;
	// A listed tab is not drawn in the bar (visibility keeps its box, so it can still be measured and scrolled to): a module is
	// either in the bar or in the list, never both, even when it is cut by a few pixels.
	const listed = (id: string): boolean => showMore && hiddenIds.includes(id);
	// The control disappears when nothing is cut off any more: do not leave the panel open on nothing.
	useEffect(() => {
		if (!showMore) {
			setOpen(false);
		}
	}, [showMore]);

	return (
		<>
			{/* As tall as the top bar (self-stretch). Scrolls instead of wrapping when there are more tabs than the bar can hold. */}
			<nav ref={navRef} aria-label={tabsLabel} className={`flex min-w-0 items-center gap-4 self-stretch overflow-x-auto ${moreLabel === undefined ? '' : NO_SCROLLBAR}`}>
				{tabs.map((tab) => (
					<React.Fragment key={tab.id}>
						{renderLink({
							href: tab.href,
							className: `${TAB_BASE} ${TAB_SIZE[density]} ${tab.current ? TAB_CURRENT : TAB_OTHER}${listed(tab.id) ? ' invisible' : ''}`,
							'aria-current': tab.current,
							// Icons only: the tooltip says what the icon is, and the name stays in the DOM for assistive technology.
							title: density === 'icons' ? labelWithBadge(tab) : undefined,
							children:
								density === 'icons' ? (
									<>
										{tab.icon !== undefined && tab.icon !== null ? (
											<TabIcon scaled>{tab.icon}</TabIcon>
										) : (
											// Initials stand in for the logo: sized for the scaled 16px box, not zoomed (they would be unreadable).
											<span aria-hidden="true" className="text-[0.625rem] font-semibold leading-none">
												{initialsOf(tab.label)}
											</span>
										)}
										{/* No room for the pill: the count stays in the accessible name and in the tooltip. */}
										<span className="sr-only">
											{tab.label}
											<ItemBadge item={tab} variant="text" />
										</span>
									</>
								) : (
									<>
										<TabIcon scaled={density === 'small'}>{tab.icon}</TabIcon>
										{tab.label}
										<ItemBadge item={tab} current={tab.current !== undefined} />
									</>
								),
						})}
					</React.Fragment>
				))}
			</nav>
			{showMore && (
				<div ref={moreRef} className="relative flex h-full shrink-0 items-center">
					{/* violations-suppress: react/no-raw-button the shell's overflow disclosure owns its geometry (as tall as the top bar) */}
					<button ref={buttonRef} type="button" className={MORE_BUTTON} aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((value) => !value)}>
						{moreLabel}
						<span aria-hidden="true">{`(${hiddenTabs.length})`}</span>
					</button>
					{open && (
						// Closes when a link inside is used: the host navigates, the tab list changes.
						// eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
						<nav ref={panelRef} id={panelId} aria-label={moreLabel} className={`${MORE_PANEL} ${panelAtStart ? PANEL_START : PANEL_END}`} onClick={() => setOpen(false)}>
							{hiddenTabs.map((tab) => (
								<React.Fragment key={tab.id}>
									{renderLink({
										href: tab.href,
										className: `${MORE_ITEM} ${tab.current ? MORE_ITEM_CURRENT : MORE_ITEM_OTHER}`,
										'aria-current': tab.current,
										children: (
											<>
												{tab.icon}
												<span className="truncate">{tab.label}</span>
												<ItemBadge item={tab} current={tab.current !== undefined} className="ml-auto" />
											</>
										),
									})}
								</React.Fragment>
							))}
						</nav>
					)}
				</div>
			)}
		</>
	);
}
