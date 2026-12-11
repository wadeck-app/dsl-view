import React, { useId, useState } from 'react';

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

	function handleChange(key: string) {
		if (controlledValue === undefined) {
			setInternalActive(key);
		}
		onChange?.(key);
	}

	const activeTab = tabs.find(t => t.key === active) ?? tabs[0];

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
			<div role="tablist" aria-label={ariaLabel} className={`${look.strip} flex gap-1 border-b border-border${fill ? ' shrink-0' : ''}`}>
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
						className={[
							`-mb-px ${look.tab} font-medium transition-colors`,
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
