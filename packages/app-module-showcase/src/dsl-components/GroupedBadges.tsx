import { Badge, HorizontalStack, Section, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useEffect, useMemo } from 'react';

import { groupTags, validateTags, type TagItem } from './groupedBadgesModel.ts';
import { reportOnce } from './reportOnce.ts';

/**
 * Labels grouped under titles, each group capped with a "+N more" badge.
 *
 * What this shows: layout is not a reason for markup. A wrapping row is `HorizontalStack wrap`, a titled block is `Section`, so this
 * component stays free of `<div>`/`className`. The numbers (group totals, hidden count) come from the model, the words from here.
 *
 * @registryCategory composite
 * @registryTags badges group
 */
export function GroupedBadges({ items, maxPerGroup = 0 }: GroupedBadgesProps) {
	const checked = useMemo(() => validateTags(items), [items]);
	useEffect(() => {
		for (const problem of checked.problems) {
			reportOnce(`[GroupedBadges] ${problem}`);
		}
	}, [checked]);
	const groups = useMemo(() => groupTags(checked.tags, maxPerGroup), [checked, maxPerGroup]);
	if (groups.length === 0) {
		return <Text text="No labels." tone="muted" />;
	}
	return (
		<VerticalStack gap="gap-4">
			{groups.map((group) => (
				<Section key={group.title} title={group.title} level={3} count={group.total}>
					<HorizontalStack wrap gap="gap-2">
						{group.shown.map((label) => (
							<Badge key={label} label={label} variant="info" />
						))}
						{group.hidden > 0 && <Badge label={`+${group.hidden} more`} variant="default" ariaLabel={`${group.hidden} more labels in ${group.title}`} />}
					</HorizontalStack>
				</Section>
			))}
		</VerticalStack>
	);
}

export interface GroupedBadgesProps {
	/** The labels: `{ label, group? }`. A malformed one is skipped and reported once. */
	items: TagItem[];
	/** Labels shown per group before "+N more". 0 shows all. */
	maxPerGroup?: number;
}
