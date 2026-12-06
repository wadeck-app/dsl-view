import React from 'react';

import { reportAuthoringMistakeByKey } from '@dsl-ui/utils/devDiagnostics.js';
import { Button } from '../controls/_Button.js';
import { PrevNextBar } from './_PrevNextBar.js';

/** What a container hands to `RangeNav`: the range shown and whether it can move either way. */
export type RangeNavData = {
	/** The range shown, already formatted (a date range, a page name). */
	label: string;
	/** True when there is nothing before the range shown. */
	atStart: boolean;
	/** True when there is nothing after the range shown. */
	atEnd: boolean;
};

export interface RangeNavProps extends RangeNavData {
	/** Called with -1 for the previous range and 1 for the next one. Required: without a function the buttons are off and the mistake is reported. */
	onShift: (step: -1 | 1) => void;
	/** Called by the "Latest" button. Without it the button is not drawn. */
	onLatest?: () => void;
	/** What one step moves by, in the accessible names and the disabled reasons: "week", "page". An empty text is reported and replaced by the default. @default 'range' */
	noun?: string;
	/** Toolbar scale of the buttons: `xs` is 22px, `sm` 26px. @default 'sm' */
	size?: 'xs' | 'sm';
	/** Accessible name of the group, to tell two navigators of a page apart. @default 'Move by <noun>' */
	ariaLabel?: string;
}

/**
 * Previous / the range shown / Next / Latest: moves through a sequence of ranges (weeks, months, pages of a report).
 * It holds no state: the container keeps the range and passes `label`, `atStart` and `atEnd`. Built on the same bar as `Pagination`.
 * The buttons are named with the noun ("Previous week") so two navigators on a page are told apart, and a disabled one says why.
 * Not in the YAML registry: it takes callbacks only a React caller can give.
 */
export function RangeNav({ label, atStart, atEnd, onShift, onLatest, noun: givenNoun = 'range', size = 'sm', ariaLabel }: RangeNavProps) {
	const nounIsText = typeof givenNoun === 'string' && givenNoun.trim() !== '';
	if (!nounIsText) {
		reportAuthoringMistakeByKey('RangeNav.noun', () => `RangeNav: noun must be a non-empty text ("week", "page"), received ${JSON.stringify(givenNoun) ?? String(givenNoun)}; using "range".`);
	}
	const noun = nounIsText ? givenNoun : 'range';
	const canShift = typeof onShift === 'function';
	if (!canShift) {
		reportAuthoringMistakeByKey('RangeNav.onShift', () => 'RangeNav: onShift is required (called with -1 for previous, 1 for next); the buttons are off.');
	}
	// A boundary that is not exactly false is a boundary: a missing value must not let the user step out of the range.
	const start = atStart !== false || !canShift;
	const end = atEnd !== false || !canShift;
	return (
		<PrevNextBar
			previousText="Previous"
			nextText="Next"
			previousName={`Previous ${noun}`}
			nextName={`Next ${noun}`}
			atStart={start}
			atEnd={end}
			onPrevious={() => onShift?.(-1)}
			onNext={() => onShift?.(1)}
			previousReason={`This is the first ${noun}.`}
			nextReason={`This is the last ${noun}.`}
			size={size}
			ariaLabel={ariaLabel ?? `Move by ${noun}`}
			after={
				onLatest ? (
					<Button variant="secondary" size={size} onClick={onLatest} disabled={end} disabledReason={end ? `You are on the latest ${noun}.` : undefined} aria-label={`Latest ${noun}`}>
						Latest
					</Button>
				) : null
			}
		>
			<span aria-live="polite" className="text-content">
				{label}
			</span>
		</PrevNextBar>
	);
}
