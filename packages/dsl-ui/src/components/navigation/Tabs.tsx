import React, { useEffect, useId, useRef, useState } from 'react';

import { Button } from '../controls/_Button.js';
import { classFor, warnUnknownChoice } from '@dsl-ui/utils/warnUnknownChoice.js';
import { nextTabIndex } from './tabKeyboard.js';

export interface TabDef {
	key: string;
	label: string;
	children: React.ReactNode;
}

export interface TabsProps {
	tabs: TabDef[];
	defaultTab?: string;
	value?: string;
	onChange?: (key: string) => void;
	/** Accessible name of the tab strip ("Step sections"): give one when a page has several tab strips, so a screen reader can tell them apart. */
	ariaLabel?: string;
	/**
	 * For a fixed-height area (a panel of a page that must not scroll as a whole): the tabs fill their parent, the strip keeps its height and
	 * only the panel scrolls (it is then a tab stop, so the keyboard can scroll it). The parent must give a height. Default false.
	 */
	fill?: boolean;
	/** `sm` is compact, for a dense panel (a step detail): smaller tabs, a tighter strip and less space between the blocks of the panel. @default 'md' */
	size?: 'md' | 'sm';
	/** Inner space of the panel: `sm` 8px, `md` 12px, `lg` 16px (the scale of `ScrollArea`). With `fill` the strip stays pinned and only the padded panel scrolls. Unset: no padding. */
	padding?: 'sm' | 'md' | 'lg';
}

// Full class names: Tailwind reads the source text.
const TAB_SIZES = { md: 'px-4 py-1.5 text-sm', sm: 'px-2.5 py-1 text-xs' } as const;
const STRIP_SIZES = { md: 'mb-5', sm: 'mb-3' } as const;
const PANEL_PADDING = { sm: 'p-2', md: 'p-3', lg: 'p-4' } as const;
const PANEL_SIZES = { md: 'space-y-4', sm: 'space-y-2' } as const;

// A strip wider than its container scrolls by itself (scrollbar hidden: the tabs are reached by click, arrow keys and focus). The 1px line under
// the tabs is an inset shadow of the strip's own padding row, so the selected tab's underline still overlaps it without being clipped by the overflow.
// @formatter:off
const STRIP_CLASSES = 'relative flex min-w-0 gap-1 overflow-x-auto pb-px shadow-[inset_0_-1px_0_var(--color-border)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';
// @formatter:on

// Brings a tab into view inside its strip by setting the strip's own scroll: scrollIntoView would also move every scrolling ancestor (the panel around).
function revealTab(strip: HTMLElement, tab: HTMLElement): void {
	const start = tab.offsetLeft;
	const end = start + tab.offsetWidth;
	if (start < strip.scrollLeft) {
		strip.scrollLeft = start;
	} else if (end > strip.scrollLeft + strip.clientWidth) {
		strip.scrollLeft = end - strip.clientWidth;
	}
}

/**
 * @registryCategory disposition
 * @registryTags tabs layout
 */
export function Tabs({ tabs, defaultTab, value: controlledValue, onChange, ariaLabel, fill = false, size = 'md', padding }: TabsProps) {
	warnUnknownChoice('Tabs', 'padding', padding, PANEL_PADDING);
	const look = {
		tab: classFor('Tabs', 'size', size, TAB_SIZES, 'md'),
		// The size is reported once, by the first lookup.
		strip: STRIP_SIZES[size === 'sm' ? 'sm' : 'md'],
		panel: `${PANEL_SIZES[size === 'sm' ? 'sm' : 'md']}${padding !== undefined && Object.prototype.hasOwnProperty.call(PANEL_PADDING, padding) ? ` ${PANEL_PADDING[padding]}` : ''}`,
	};
	const [internalActive, setInternalActive] = useState(defaultTab ?? tabs[0]?.key ?? '');
	const active = controlledValue ?? internalActive;
	const idBase = useId();
	const stripRef = useRef<HTMLDivElement>(null);

	function handleChange(key: string) {
		if (controlledValue === undefined) {
			setInternalActive(key);
		}
		onChange?.(key);
	}

	const activeTab = tabs.find(t => t.key === active) ?? tabs[0];

	// The chosen tab (a click, the arrow keys, the page's own value) is kept in view of the strip.
	useEffect(() => {
		const strip = stripRef.current;
		const chosen = strip?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
		if (strip && chosen) {
			revealTab(strip, chosen);
		}
	}, [active]);

	// Arrow keys, Home and End move between tabs (roving tabindex); the focused tab is also selected.
	function handleKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, index: number) {
		const next = nextTabIndex(e.key, index, tabs.length);
		if (next === null) {
			return;
		}
		e.preventDefault();
		const target = tabs[next];
		if (!target) {
			return;
		}
		handleChange(target.key);
		e.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
	}

	return (
		<div className={fill ? 'flex h-full min-h-0 flex-col' : undefined}>
			<div ref={stripRef} role="tablist" aria-label={ariaLabel} className={`${look.strip} ${STRIP_CLASSES}${fill ? ' shrink-0' : ''}`}>
				{tabs.map(({ key, label }, index) => (
					<Button
						key={key}
						type="button"
						role="tab"
						id={`${idBase}-tab-${key}`}
						aria-selected={activeTab?.key === key}
						aria-controls={`${idBase}-panel`}
						tabIndex={activeTab?.key === key ? 0 : -1}
						variant="chip"
						size="none"
						onClick={() => handleChange(key)}
						onKeyDown={e => handleKeyDown(e, index)}
						onFocus={e => stripRef.current && revealTab(stripRef.current, e.currentTarget)}
						className={[
							`-mb-px shrink-0 ${look.tab} font-medium focus-visible:ring-inset focus-visible:ring-offset-0 transition-colors`,
							// Only the border *colour* is set here - chip's own border-width (1px, all
							// sides) is left untouched to avoid a width collision on the same element.
							activeTab?.key === key
								? 'border-transparent border-b-primary text-primary'
								: 'border-transparent text-muted hover:text-content hover:border-b-border',
						].join(' ')}
					>
						{label}
					</Button>
				))}
			</div>
			<div
				role="tabpanel"
				id={`${idBase}-panel`}
				aria-labelledby={activeTab ? `${idBase}-tab-${activeTab.key}` : undefined}
				className={fill ? `min-h-0 flex-1 ${look.panel} overflow-auto` : look.panel}
				tabIndex={fill ? 0 : undefined}
			>
				{activeTab?.children}
			</div>
		</div>
	);
}
