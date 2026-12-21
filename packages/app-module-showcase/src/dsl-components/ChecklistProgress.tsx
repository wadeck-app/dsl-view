import { Badge, HorizontalStack, Progress, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useEffect, useMemo } from 'react';

import { summarize, validateItems, type ChecklistItem } from './checklistModel.ts';
import { reportOnce } from './reportOnce.ts';

/**
 * A progress bar over a list of steps, with the next step named.
 *
 * What this shows: a business component can be nothing but derived state (`summarize`: counts, a sentence, the next open item) handed to
 * dsl-ui. No fork is needed because `Progress` already draws the bar (rule `dsl-renderer/no-duplicate-of-dsl-ui` and the fork `@lacks`
 * check exist to stop a fork where dsl-ui has the component). The wording lives in the model so a test can pin it.
 *
 * @registryCategory composite
 * @registryTags checklist progress
 */
export function ChecklistProgress({ items, title }: ChecklistProgressProps) {
	const checked = useMemo(() => validateItems(items), [items]);
	useEffect(() => {
		for (const problem of checked.problems) {
			reportOnce(`[ChecklistProgress] ${problem}`);
		}
	}, [checked]);
	const summary = summarize(checked.items);
	return (
		<VerticalStack gap="gap-3">
			<Progress value={summary.doneCount} max={Math.max(summary.total, 1)} label={title ?? summary.sentence} valueLabel={summary.sentence} showValue />
			{checked.items.map((item: ChecklistItem) => (
				<HorizontalStack key={item.label} gap="gap-2" align="items-center">
					<Badge label={item.done ? 'Done' : 'Open'} variant={item.done ? 'success' : 'default'} />
					<Text text={item.label} tone={item.done ? 'muted' : 'default'} />
				</HorizontalStack>
			))}
			{summary.next !== undefined && <Text text={`Next: ${summary.next}`} size="sm" tone="muted" />}
		</VerticalStack>
	);
}

export interface ChecklistProgressProps {
	/** The steps: `{ label, done }`, in the order they are done. A malformed one is skipped and reported once. */
	items: ChecklistItem[];
	/** Label of the bar. Default: the summary sentence. */
	title?: string;
}
