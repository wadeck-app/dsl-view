import React, { useEffect, useRef, useState } from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';

import { Button } from '../controls/_Button.js';
import { Badge } from '../display/Badge.js';
import { classFor, warnUnknownChoice } from '@dsl-ui/utils/warnUnknownChoice.js';

export interface TabDef {
	key: string;
	label: string;
	/** A number drawn in a small badge after the label and read in the name of the tab ("Needs you 3"). Unset: no badge. 0 is drawn. */
	count?: number;
	/** With `count`: the badge is solid red (something needs the reader) instead of subtle. @default false */
	attention?: boolean;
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
	/** The tabs move to a further line when the strip is too narrow, instead of scrolling sideways (a narrow column whose last tab would be out of sight with no cue). Default false: the strip scrolls. */
	wrap?: boolean;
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
const STRIP_WRAP_CLASSES = 'relative flex min-w-0 flex-wrap gap-1 pb-px shadow-[inset_0_-1px_0_var(--color-border)]';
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
export function Tabs({ tabs, defaultTab, value: controlledValue, onChange, ariaLabel, fill = false, wrap = false, size = 'md', padding }: TabsProps) {
	warnUnknownChoice('Tabs', 'padding', padding, PANEL_PADDING);
	const look = {
		tab: classFor('Tabs', 'size', size, TAB_SIZES, 'md'),
		// The size is reported once, by the first lookup.
		strip: STRIP_SIZES[size === 'sm' ? 'sm' : 'md'],
		panel: `${PANEL_SIZES[size === 'sm' ? 'sm' : 'md']}${padding !== undefined && Object.prototype.hasOwnProperty.call(PANEL_PADDING, padding) ? ` ${PANEL_PADDING[padding]}` : ''}`,
	};
	const [internalActive, setInternalActive] = useState(defaultTab ?? tabs[0]?.key ?? '');
	const active = controlledValue ?? internalActive;
	const stripRef = useRef<HTMLDivElement>(null);

	// Radix reports a mouse press twice (the press itself, then the focus it gives the tab, before the parent re-renders): one report per event.
	const reportedRef = useRef<string | null>(null);

	function handleChange(key: string) {
		if (reportedRef.current === key) {
			return;
		}
		reportedRef.current = key;
		queueMicrotask(() => {
			reportedRef.current = null;
		});
		if (controlledValue === undefined) {
			setInternalActive(key);
		}
		onChange?.(key);
	}

	const activeTab = tabs.find(t => t.key === active) ?? tabs[0];
	// Radix is always driven (controlled): the fallback to the first tab and the controlled / uncontrolled split stay decided here.
	const activeKey = activeTab?.key ?? '';

	// The chosen tab (a click, the arrow keys, the page's own value) is kept in view of the strip.
	useEffect(() => {
		const strip = stripRef.current;
		const chosen = strip?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
		if (strip && chosen) {
			revealTab(strip, chosen);
		}
	}, [active]);

	return (
		<TabsPrimitive.Root value={activeKey} onValueChange={handleChange} className={fill ? 'flex h-full min-h-0 flex-col' : undefined}>
			{/* Radix gives Arrow/Home/End keys (wrapping, selecting the focused tab), ids and aria-controls/labelledby. Its list would be an extra tab stop that redirects to the active tab, and its tabs start all at -1: both are set explicitly so only the selected tab is a tab stop. */}
			<TabsPrimitive.List ref={stripRef} aria-label={ariaLabel} tabIndex={-1} className={`${look.strip} ${wrap ? STRIP_WRAP_CLASSES : STRIP_CLASSES}${fill ? ' shrink-0' : ''}`}>
				{tabs.map(({ key, label, count, attention }) => (
					<TabsPrimitive.Trigger key={key} value={key} asChild>
						<Button
							variant="chip"
							size="none"
							tabIndex={activeKey === key ? 0 : -1}
							onFocus={e => stripRef.current && revealTab(stripRef.current, e.currentTarget)}
							className={[
								`-mb-px shrink-0 ${look.tab} font-medium focus-visible:ring-inset focus-visible:ring-offset-0 transition-colors`,
								// Only the border *colour* is set here - chip's own border-width (1px, all
								// sides) is left untouched to avoid a width collision on the same element.
								activeKey === key
									? 'border-transparent border-b-primary text-primary'
									: 'border-transparent text-muted hover:text-content hover:border-b-border',
							].join(' ')}
						>
							{label}
							{typeof count === 'number' && (
								<span data-testid="tab-count" data-attention={attention ? 'true' : undefined} className="ml-1.5 inline-flex">
									{' '}<Badge label={String(count)} size="xs" variant={attention ? 'danger' : 'default'} tone={attention ? 'solid' : 'subtle'} />
								</span>
							)}
						</Button>
					</TabsPrimitive.Trigger>
				))}
			</TabsPrimitive.List>
			{/* Radix makes the panel a tab stop by default; only a scrolling (fill) panel must stay one. */}
			<TabsPrimitive.Content
				value={activeKey}
				tabIndex={fill ? 0 : undefined}
				className={fill ? `min-h-0 flex-1 ${look.panel} overflow-auto` : look.panel}
			>
				{activeTab?.children}
			</TabsPrimitive.Content>
		</TabsPrimitive.Root>
	);
}
