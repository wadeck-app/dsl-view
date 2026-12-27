import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';

import { reportAuthoringMistakeByKey } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { ResizeHandle } from './ResizeHandle.js';

/** The least the user can give the first pane, in px. */
export const SPLIT_MIN_WIDTH = 240;
/** The most the user can give the first pane, and the most the automatic width reaches, in px. */
export const SPLIT_MAX_WIDTH = 640;
/** The automatic width never goes under this, in px. */
export const SPLIT_DEFAULT_WIDTH = 300;
/** Share of the container the first pane takes until the user drags the separator, when `defaultShare` is not given. */
export const SPLIT_DEFAULT_SHARE = 0.22;
/** The second pane keeps at least `1 - maxShare` of the container, whatever the user asks for, when `maxShare` is not given. */
export const SPLIT_DEFAULT_MAX_SHARE = 0.45;

/** The widest the first pane may be: `maxShare` of the container when it is known (`container` above 0), within the absolute limits. */
function maxWidthFor(container: number, maxShare: number): number {
	return container > 0 ? Math.max(SPLIT_MIN_WIDTH, Math.min(SPLIT_MAX_WIDTH, Math.floor(container * maxShare))) : SPLIT_MAX_WIDTH;
}

/** Keeps a width inside the limits: the absolute ones, and no more than `maxShare` of the container when that is known (`container` above 0). */
export function clampSplitWidth(width: number, container = 0, maxShare: number = SPLIT_DEFAULT_MAX_SHARE): number {
	return Math.min(maxWidthFor(container, maxShare), Math.max(SPLIT_MIN_WIDTH, Math.round(width)));
}

/** The width of the first pane while the user has not chosen one: a share of the container, so it grows with the screen. */
export function autoSplitWidth(container: number, share: number = SPLIT_DEFAULT_SHARE): number {
	return Math.min(SPLIT_MAX_WIDTH, Math.max(SPLIT_DEFAULT_WIDTH, Math.round(container * share)));
}

/**
 * The width the user chose and saved under `storageKey`, or undefined when nothing valid is saved. A storage that throws (private mode) means "nothing
 * saved", with one warning so the cause is visible.
 */
export function readSavedSplitWidth(storageKey: string, maxShare: number = SPLIT_DEFAULT_MAX_SHARE): number | undefined {
	try {
		const saved = Number(window.localStorage.getItem(storageKey));
		return Number.isFinite(saved) && saved > 0 ? clampSplitWidth(saved, 0, maxShare) : undefined;
	} catch (error) {
		console.warn(`SplitPane: the saved width under "${storageKey}" cannot be read (${String(error)}); the automatic width is used.`);
		return undefined;
	}
}

function saveWidth(storageKey: string, width: number): void {
	try {
		window.localStorage.setItem(storageKey, String(width));
	} catch (error) {
		console.warn(`SplitPane: the width cannot be saved under "${storageKey}" (${String(error)}); it resets on reload.`);
	}
}

export interface SplitPaneProps {
	/**
	 * The first pane (a list, a navigation).
	 * @slot tag:atomic, tag:composite, tag:disposition
	 */
	list: ReactNode;
	/**
	 * The second pane (the detail of the item chosen in the first one).
	 * @slot tag:atomic, tag:composite, tag:disposition
	 */
	detail: ReactNode;
	/** An item is open: below the breakpoint the second pane replaces the first (stacked); the caller renders its own back control in it. */
	detailOpen: boolean;
	/** The key the chosen width is saved under (localStorage). Required, and unique per place that uses the component: two panes with one key would share a width. Missing: reported, and the width is not saved. */
	storageKey: string;
	/** Share of the container the first pane takes until the user chooses a width, between 0 and 1. Default 0.22. */
	defaultShare?: number;
	/** The most of the container the first pane may take, between 0 and 1: the second pane keeps the rest. Default 0.45. */
	maxShare?: number;
	/** Name of the separator for assistive technology. Default "Resize the panes". */
	separatorLabel?: string;
	/** Accessible name of the first pane (it then has the role "region"). Not set: the pane has no role. */
	listLabel?: string;
	/** Accessible name of the second pane (it then has the role "region"). Not set: the pane has no role. */
	detailLabel?: string;
}

/** A share between 0 (excluded) and 1; anything else is reported once and replaced by the default. */
function shareOr(name: string, value: unknown, fallback: number): number {
	if (typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= 1) {
		return value;
	}
	reportAuthoringMistakeByKey(`SplitPane.${name}`, () => `SplitPane: \`${name}\` must be a number above 0 and at most 1, received ${JSON.stringify(value) ?? String(value)}; using ${fallback}.`);
	return fallback;
}

/**
 * Two panes side by side with a resizable separator (a `ResizeHandle` on the edge of the first pane). The first pane takes `defaultShare` of the container
 * (measured with a ResizeObserver, so it grows with the screen) until the user drags the separator, or focuses it and presses the arrow keys (Home and End
 * for the limits): that width is then kept under `storageKey`, saved when the drag ends or after each key step. A width that is only clamped for display
 * (a small window) is never written back, so the choice comes back when the window grows again.
 * Below the lg breakpoint (1024 px) one pane is shown at a time: the first one, or the second once `detailOpen`.
 *
 * @registryCategory disposition
 * @registryTags split pane list detail master resizable
 */
export function SplitPane({
	list,
	detail,
	detailOpen,
	storageKey,
	defaultShare: givenDefaultShare = SPLIT_DEFAULT_SHARE,
	maxShare: givenMaxShare = SPLIT_DEFAULT_MAX_SHARE,
	separatorLabel = 'Resize the panes',
	listLabel,
	detailLabel,
}: SplitPaneProps) {
	const defaultShare = shareOr('defaultShare', givenDefaultShare, SPLIT_DEFAULT_SHARE);
	const maxShare = shareOr('maxShare', givenMaxShare, SPLIT_DEFAULT_MAX_SHARE);
	// Without a key nothing is read or saved: the pane still works, the width resets on reload.
	const saveKey = typeof storageKey === 'string' && storageKey.trim() !== '' ? storageKey : undefined;
	if (saveKey === undefined) {
		reportAuthoringMistakeByKey('SplitPane.storageKey', () => 'SplitPane needs a `storageKey` (the localStorage key the chosen width is saved under), for example "my-app.listWidth": the width is not saved.');
	}
	const box = useRef<HTMLDivElement>(null);
	const [container, setContainer] = useState(0);
	// The width the user chose: set while dragging (the pane follows the pointer), saved when the gesture ends. Only a gesture of the user sets it.
	const [chosen, setChosen] = useState<number | undefined>(() => (saveKey === undefined ? undefined : readSavedSplitWidth(saveKey, maxShare)));

	// A layout effect: the measure and the re-render it causes both happen before the browser paints, so the first paint already has the clamped width.
	useLayoutEffect(() => {
		const element = box.current;
		if (element === null) {
			return;
		}
		const measure = (): void => setContainer(element.clientWidth);
		measure();
		const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
		observer?.observe(element);
		return () => observer?.disconnect();
	}, []);

	const shown = chosen === undefined ? autoSplitWidth(container, defaultShare) : clampSplitWidth(chosen, container, maxShare);
	const maxWidth = maxWidthFor(container, maxShare);
	if (maxWidth <= SPLIT_MIN_WIDTH) {
		// A container so narrow that the first pane has no room to move: nothing to resize (and ResizeHandle would report min >= max).
		reportAuthoringMistakeByKey('SplitPane.narrow', () => `SplitPane: the container is ${container}px wide, too narrow to resize the first pane (it is at ${SPLIT_MIN_WIDTH}px); the separator is hidden.`);
	}

	return (
		<div ref={box} className="flex h-full min-h-0 w-full overflow-hidden" style={{ '--split-pane-first-w': `${shown}px` } as CSSProperties}>
			<div
				data-pane="list"
				role={listLabel === undefined ? undefined : 'region'}
				aria-label={listLabel}
				className={`${detailOpen ? 'max-lg:hidden lg:flex' : 'flex'} relative min-h-0 w-full shrink-0 flex-col border-r border-border lg:w-[var(--split-pane-first-w)]`}
			>
				{list}
				{maxWidth > SPLIT_MIN_WIDTH && (
					<ResizeHandle
						label={separatorLabel}
						edge="right"
						value={shown}
						min={SPLIT_MIN_WIDTH}
						max={maxWidth}
						onChange={setChosen}
						onCommit={width => {
							if (saveKey !== undefined) {
								saveWidth(saveKey, width);
							}
						}}
						className="max-lg:hidden"
					/>
				)}
			</div>
			<div
				data-pane="detail"
				role={detailLabel === undefined ? undefined : 'region'}
				aria-label={detailLabel}
				className={`${detailOpen ? 'flex' : 'max-lg:hidden lg:flex'} min-h-0 min-w-0 flex-1 flex-col`}
			>
				{detail}
			</div>
		</div>
	);
}
