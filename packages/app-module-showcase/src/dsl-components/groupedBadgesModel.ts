// Pure logic of GroupedBadges: group tags by key, sort, cap, and say how many were hidden.

export interface TagItem {
	label: string;
	group?: string;
}

export interface BadgeGroup {
	title: string;
	shown: string[];
	/** How many labels the cap hid. */
	hidden: number;
	total: number;
}

const isTag = (raw: unknown): raw is TagItem => typeof raw === 'object' && raw !== null && typeof (raw as TagItem).label === 'string' && (raw as TagItem).label !== '';

export function validateTags(raw: unknown): { tags: TagItem[]; problems: string[] } {
	if (!Array.isArray(raw)) {
		return { tags: [], problems: [`items must be a list of { label, group? }, got ${raw === undefined ? 'nothing' : typeof raw}.`] };
	}
	const tags: TagItem[] = [];
	const problems: string[] = [];
	raw.forEach((candidate, index) => {
		if (isTag(candidate)) {
			tags.push(candidate);
		} else {
			problems.push(`item ${index} skipped: it needs a non-empty label (got ${JSON.stringify(candidate)}).`);
		}
	});
	return { tags, problems };
}

/** Groups sorted by title (the unnamed group last), labels sorted and de-duplicated inside, at most `maxPerGroup` shown (0 or less: all). */
export function groupTags(tags: TagItem[], maxPerGroup: number, fallbackTitle = 'Other'): BadgeGroup[] {
	const byGroup = new Map<string, Set<string>>();
	for (const tag of tags) {
		const title = tag.group !== undefined && tag.group !== '' ? tag.group : fallbackTitle;
		byGroup.set(title, (byGroup.get(title) ?? new Set<string>()).add(tag.label));
	}
	const cap = maxPerGroup > 0 ? maxPerGroup : Number.POSITIVE_INFINITY;
	return [...byGroup]
		.sort(([a], [b]) => (a === fallbackTitle ? 1 : b === fallbackTitle ? -1 : a.localeCompare(b)))
		.map(([title, labels]) => {
			const sorted = [...labels].sort((a, b) => a.localeCompare(b));
			return { title, shown: sorted.slice(0, cap), hidden: Math.max(sorted.length - cap, 0), total: sorted.length };
		});
}
