// Pure logic of ChecklistProgress: counting and the sentence that sums it up.

export interface ChecklistItem {
	label: string;
	done: boolean;
}

const isItem = (raw: unknown): raw is ChecklistItem => typeof raw === 'object' && raw !== null && typeof (raw as ChecklistItem).label === 'string' && (raw as ChecklistItem).label !== '' && typeof (raw as ChecklistItem).done === 'boolean';

export function validateItems(raw: unknown): { items: ChecklistItem[]; problems: string[] } {
	if (!Array.isArray(raw)) {
		return { items: [], problems: [`items must be a list of { label, done }, got ${raw === undefined ? 'nothing' : typeof raw}.`] };
	}
	const items: ChecklistItem[] = [];
	const problems: string[] = [];
	raw.forEach((candidate, index) => {
		if (isItem(candidate)) {
			items.push(candidate);
		} else {
			problems.push(`item ${index} skipped: it needs a non-empty label and a boolean done (got ${JSON.stringify(candidate)}).`);
		}
	});
	return { items, problems };
}

export interface ChecklistSummary {
	doneCount: number;
	total: number;
	/** First item not done, in the given order: what to do next. */
	next: string | undefined;
	/** "3 of 5 done", "All done" or "Nothing to do". */
	sentence: string;
}

export function summarize(items: ChecklistItem[]): ChecklistSummary {
	const doneCount = items.filter((item) => item.done).length;
	const total = items.length;
	const next = items.find((item) => !item.done)?.label;
	const sentence = total === 0 ? 'Nothing to do' : doneCount === total ? 'All done' : `${doneCount} of ${total} done`;
	return { doneCount, total, next, sentence };
}
