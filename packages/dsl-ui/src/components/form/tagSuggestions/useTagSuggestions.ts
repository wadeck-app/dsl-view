import { useMemo } from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';

import { rankTags, tagCounts, uniqueTags, type RankedTag } from './rankTags.js';

const NO_TAGS: string[] = [];

export interface TagSuggestionRows {
	/** Distinct suggested tags matching the draft, best first, without the chosen ones, cut at `maxSuggestions`. */
	ranked: RankedTag[];
	/** Uses per suggested tag (the suggestions hold a tag once per use). */
	counts: Record<string, number>;
	/** The draft, trimmed. */
	typed: string;
	/** A last row exists: the typed text is not yet chosen. */
	hasLastRow: boolean;
	/** The spelling the last row adds when the typed text is a known tag in another case ("Perm" for "perm"); undefined when the text is new. */
	known: string | undefined;
}

/** The suggestions of a FieldTags that has `suggestions`: validated once, ranked on every draft. A value that is not a list of strings is reported and ignored. */
export function useTagSuggestions(suggestions: unknown, draft: string, chosen: readonly string[], maxSuggestions: number, label: string): TagSuggestionRows {
	const list = useMemo(() => {
		if (suggestions === undefined) {
			return NO_TAGS;
		}
		if (!Array.isArray(suggestions)) {
			reportAuthoringMistake(`[FieldTags] "${label}": suggestions must be an array of strings, got ${suggestions === null ? 'null' : typeof suggestions}. No suggestion is shown.`);
			return NO_TAGS;
		}
		const strings = suggestions.filter((item): item is string => typeof item === 'string');
		if (strings.length !== suggestions.length) {
			reportAuthoringMistake(`[FieldTags] "${label}": suggestions holds ${suggestions.length - strings.length} entries that are not strings; they are ignored.`);
		}
		return strings;
	}, [suggestions, label]);
	const counts = useMemo(() => tagCounts(list), [list]);
	const pool = useMemo(() => uniqueTags(list), [list]);
	const typed = draft.trim();
	return useMemo(() => {
		const ranked = rankTags(typed, pool, { counts, exclude: chosen }).slice(0, Math.max(0, maxSuggestions));
		const lower = typed.toLowerCase();
		const chosenLower = new Set(chosen.map(tag => tag.toLowerCase()));
		const known = typed === '' ? undefined : pool.find(tag => tag.toLowerCase() === lower);
		return { ranked, counts, typed, hasLastRow: typed !== '' && !chosenLower.has(lower), known };
	}, [typed, pool, counts, chosen, maxSuggestions]);
}
