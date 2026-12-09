import React from 'react';

/** The look of a highlighted match: the soft warning tint, with the text colour kept. */
const MARK_CLASS = 'rounded-sm bg-warning/40 text-content';
// Not colour alone: the active match is also bold and underlined.
const ACTIVE_MARK_CLASS = 'rounded-sm bg-primary font-semibold text-on-primary underline decoration-2 underline-offset-2';

const escapeRegExp = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// One compiled pattern is kept: a pane searches the same query in thousands of lines, one after the other.
let cached: { query: string; caseSensitive: boolean; re: RegExp } | null = null;

function patternFor(query: string, caseSensitive: boolean): RegExp {
	if (cached === null || cached.query !== query || cached.caseSensitive !== caseSensitive) {
		cached = { query, caseSensitive, re: new RegExp(escapeRegExp(query), caseSensitive ? 'g' : 'gi') };
	}
	cached.re.lastIndex = 0;
	return cached.re;
}

/**
 * Every literal occurrence of `query` in `text`, as [start, end) positions in `text`, left to right, never overlapping. The query is
 * text, never a pattern: `a.*(` finds exactly that. Case-insensitive unless `caseSensitive`. An empty query finds nothing; a query of
 * spaces is a query like any other here (HighlightedText is the one that ignores it).
 */
export function findMatchRanges(text: string, query: string, caseSensitive = false): Array<[number, number]> {
	if (typeof text !== 'string' || typeof query !== 'string' || query === '') {
		return [];
	}
	const re = patternFor(query, caseSensitive);
	const found: Array<[number, number]> = [];
	let m: RegExpExecArray | null;
	while ((m = re.exec(text)) !== null) {
		found.push([m.index, m.index + m[0].length]);
	}
	return found;
}

/** One highlighted match. `active` draws it stronger and gives it `data-active`; `current` adds `aria-current` (only one element of a text should carry it). */
export function HighlightMark({ active = false, current = active, children }: { active?: boolean; current?: boolean; children: React.ReactNode }): React.ReactElement {
	return (
		<mark data-active={active ? 'true' : undefined} aria-current={current ? 'true' : undefined} className={active ? ACTIVE_MARK_CLASS : MARK_CLASS}>
			{children}
		</mark>
	);
}

/**
 * The text cut into plain strings and marks at the given [start, end) ranges (sorted, not overlapping). `activeIndex` is the position
 * in `ranges` of the active one (-1 for none). Parts are React text or elements: nothing is parsed as HTML.
 */
export function highlightParts(text: string, ranges: ReadonlyArray<readonly [number, number]>, activeIndex = -1): React.ReactNode[] {
	const parts: React.ReactNode[] = [];
	let at = 0;
	ranges.forEach(([from, to], j) => {
		if (from > at) {
			parts.push(text.slice(at, from));
		}
		parts.push(
			<HighlightMark key={j} active={j === activeIndex}>
				{text.slice(from, to)}
			</HighlightMark>,
		);
		at = to;
	});
	if (at < text.length) {
		parts.push(text.slice(at));
	}
	return parts;
}

export interface HighlightedTextProps {
	/** The text to show. Always drawn as text, never as HTML; its content is the same with or without highlight. */
	text: string;
	/** What to highlight: literal text (never a pattern), every occurrence is wrapped in a mark. Empty, missing or only spaces: no mark, the text is shown as it is. */
	query?: string;
	/** Whether upper and lower case differ in the search. Default false. */
	caseSensitive?: boolean;
	/** The 0-based match drawn stronger (bold, underlined, `data-active="true"`, `aria-current`), among the matches in the order of the text. Not given or beyond the last match: none is. */
	activeMatch?: number;
}

/**
 * Text with the occurrences of a search text marked.
 *
 * @registryCategory atomic
 * @registryTags highlight search match
 */
export function HighlightedText({ text, query, caseSensitive = false, activeMatch }: HighlightedTextProps): React.ReactElement {
	const searching = typeof query === 'string' && query.trim() !== '';
	const ranges = searching ? findMatchRanges(text, query, caseSensitive) : [];
	const active = typeof activeMatch === 'number' && Number.isInteger(activeMatch) && activeMatch >= 0 && activeMatch < ranges.length ? activeMatch : -1;
	return <span>{ranges.length === 0 ? text : highlightParts(text, ranges, active)}</span>;
}
