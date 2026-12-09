import { EyeOff } from 'lucide-react';
import React, { useEffect, useId, useRef } from 'react';

import { Tooltip } from '../overlay/Tooltip.js';
import type { AbTest } from './abTypes.js';

// The row sits on the two tracks of the dock (label column, options), so every label column has the width of the longest label.
const ROW_CLASS = 'grid gap-x-0 items-stretch overflow-hidden rounded-[1.25rem] border border-border bg-surface text-xs';
// max-w: the label never takes more than 6rem below 640px (then 20rem or 40% of the window), so on a phone the options keep room (and scroll).
const LABEL_CLASS = 'flex min-w-0 max-w-24 sm:max-w-[min(20rem,40vw)] items-center justify-between gap-1 border-r border-border bg-bg pl-4 pr-2 text-xs font-medium text-muted';
const HIDE_CLASS = 'shrink-0 cursor-pointer rounded-full p-1 text-muted hover:bg-surface hover:text-content';
// py-1.5 + text-sm: at least 32px tall, a comfortable target to compare many variants.
// shrink-0 + min-w-14: a cell keeps its natural width, so the row scrolls sideways instead of wrapping or cutting a cell.
const CELL_BASE = 'shrink-0 min-w-14 whitespace-nowrap rounded-full px-3 py-1.5 text-center text-sm font-semibold transition-colors cursor-pointer';
// From 4 options the cells share the spare width of the row; Off / On keep their own width, left-aligned.
const CELL_GROW = 'grow';
const CELL_ON = 'bg-primary-solid text-primary-ink';
const CELL_OFF = 'text-muted hover:bg-bg hover:text-content';

// Keyboard focus only (a click also focuses a button, and its hint would then stay on screen). Where the engine does not
// know the selector, the hint is shown rather than lost.
function isKeyboardFocus(el: HTMLElement): boolean {
	try {
		return el.matches(':focus-visible');
	} catch {
		return true;
	}
}

/**
 * Rows share the label column of the dock (subgrid), so the labels line up. A label wider than the column is cut; its tooltip has it whole.
 *
 * `onHint` receives the hint of the option under the pointer or holding the keyboard focus, and null when it leaves.
 * `folded`: the dock is folded (hidden); the chosen option is brought back into view when it unfolds.
 */
export function AbRow({
	test,
	onHide,
	onHint,
	folded = false,
}: {
	test: AbTest;
	onHide: () => void;
	onHint?: (hint: string | null) => void;
	folded?: boolean;
}): React.ReactElement {
	const grows = test.options.length > 3;
	const cell = (id: string): string => `${CELL_BASE} ${grows ? `${CELL_GROW} ` : ''}${id === test.value ? CELL_ON : CELL_OFF}`;
	const hintIdBase = useId();
	const selectedRef = useRef<HTMLButtonElement | null>(null);
	const groupRef = useRef<HTMLDivElement | null>(null);
	// The row scrolls sideways when it does not fit (narrow screen): keep the chosen option visible, on mount and on each change.
	// Only a change of the choice, a resize or the pointer leaving the row brings the chosen option back: a user who
	// scrolls the row to look at the other options is never fought while the pointer is over it.
	const reveal = (): void => {
		const el = selectedRef.current;
		// jsdom has no scrollIntoView; a display:none (folded) dock has no layout to scroll.
		if (folded || !el || typeof el.scrollIntoView !== 'function') {
			return;
		}
		el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	};
	useEffect(() => {
		const el = selectedRef.current;
		if (folded || !el || typeof el.scrollIntoView !== 'function') {
			return;
		}
		reveal();
		// Layout settles after the first paint (fonts change the option widths, the dock sizes itself, the window resizes): reveal again then.
		const group = groupRef.current;
		if (!group || typeof ResizeObserver === 'undefined') {
			return;
		}
		const observer = new ResizeObserver(() => reveal());
		observer.observe(group);
		observer.observe(el);
		return () => observer.disconnect();
	}, [test.value, folded]);
	return (
		<div className={ROW_CLASS} style={{ gridTemplateColumns: 'subgrid', gridColumn: '1 / -1' }}>
			<span className={LABEL_CLASS}>
				{/* The group below already names the row (aria-label): the tooltip only shows the label whole when it is cut. */}
				<Tooltip content={test.label} describe={false} className="min-w-0">
					<span className="min-w-0 truncate">{test.label}</span>
				</Tooltip>
				<Tooltip content={`Hide the "${test.label}" test. Its choice stays applied; a reminder chip lets you bring it back.`} className="shrink-0">
					{/* violations-suppress: react/no-raw-button AbDock IS the atomic wrapper for the A/B option picker; its row buttons own their geometry */}
					<button type="button" onClick={onHide} aria-label={`Hide ${test.label}`} className={HIDE_CLASS}>
						<EyeOff size={12} />
					</button>
				</Tooltip>
			</span>
			<div
				ref={groupRef}
				role="group"
				aria-label={test.label}
				// One line, never wrapped: it scrolls sideways when the options do not fit. Leaving the row with the pointer brings
				// the chosen option back into view, unless the keyboard focus is inside the row.
				onMouseLeave={(e) => {
					if (!e.currentTarget.contains(document.activeElement)) {
						reveal();
					}
				}}
				className="flex min-w-0 gap-1 overflow-x-auto p-1 [scrollbar-width:thin]"
			>
				{test.options.map((o, index) => {
					const selected = o.id === test.value;
					const hintId = `${hintIdBase}-${index}`;
					return (
						<React.Fragment key={o.id}>
							{/* The hint as the accessible description (the name stays the label). The dock shows the same hint above itself on hover and keyboard focus. */}
							<span id={hintId} className="sr-only">
								{o.title}
							</span>
							{/* violations-suppress: react/no-raw-button AbDock IS the atomic wrapper for the A/B option picker; its row buttons own their geometry */}
							<button
								ref={selected ? selectedRef : undefined}
								type="button"
								onClick={() => test.onSelect(o.id)}
								onFocus={(e) => {
									if (isKeyboardFocus(e.currentTarget)) {
										onHint?.(o.title);
									}
								}}
								onBlur={() => onHint?.(null)}
								onMouseEnter={() => onHint?.(o.title)}
								onMouseLeave={() => onHint?.(null)}
								aria-pressed={selected}
								aria-describedby={hintId}
								className={cell(o.id)}
							>
								{o.label}
							</button>
						</React.Fragment>
					);
				})}
				{test.actions?.map((action, index) => (
						<React.Fragment key={action.id}>
						<span id={`${hintIdBase}-action-${index}`} className="sr-only">
							{action.title}
						</span>
						{/* violations-suppress: react/no-raw-button AbDock IS the atomic wrapper for the A/B option picker; its row buttons own their geometry */}
						<button
							type="button"
							onClick={action.onClick}
							onFocus={(e) => {
								if (isKeyboardFocus(e.currentTarget)) {
									onHint?.(action.title);
								}
							}}
							onBlur={() => onHint?.(null)}
							aria-describedby={`${hintIdBase}-action-${index}`}
							onMouseEnter={() => onHint?.(action.title)}
							onMouseLeave={() => onHint?.(null)}
							className="ml-1 shrink-0 rounded-full border border-border px-3 py-1 text-xs font-medium text-muted hover:bg-muted-bg hover:text-content"
						>
							{action.label}
						</button>
				</React.Fragment>
				))}
			</div>
		</div>
	);
}
