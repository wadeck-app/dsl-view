// Built by `app-core-cli package` into dist-module/dsl-lib/entries.mjs. The default export lists the components the shell registers as
// "showcase:<name>". Two sources: the library @wadeck-app/dsl-lib-showcase (it ships no component today) and the worked examples of this folder.
//
// Registration recipe (the generated registry, `entries.tsx`, is not used here: it would be written under a `generated/` folder):
// - each component carries `@registryCategory` so `known-keys.json` (next to this file, `npm run generate-known-keys`) lists its YAML keys;
// - the entry below reads those keys from the node (`resolveExpressionValue` turns `$sources.x` / `$vars.x` into values) and passes them as props;
// - `knownKeys` here must equal the props of the component: the staleness test of known-keys.json compares both.
import { resolveExpressionValue, type ComponentRegistryEntry } from '@wadeck-app/dsl-renderer';
import { createShowcaseLibEntries } from '@wadeck-app/dsl-lib-showcase';
import { createElement } from 'react';

import { ChecklistProgress, type ChecklistProgressProps } from './ChecklistProgress.tsx';
import { GroupedBadges, type GroupedBadgesProps } from './GroupedBadges.tsx';
import { UsageBoard, type UsageBoardProps } from './UsageBoard.tsx';

const entries: ComponentRegistryEntry[] = [
	{
		name: 'UsageBoard',
		category: 'composite',
		tags: ['usage', 'meter', 'board'],
		knownKeys: ['rows', 'unit', 'emptyMessage'],
		render: ({ node, ctx }) =>
			createElement(UsageBoard, {
				rows: resolveExpressionValue(node['rows'], ctx) as UsageBoardProps['rows'],
				unit: resolveExpressionValue(node['unit'], ctx) as UsageBoardProps['unit'],
				emptyMessage: resolveExpressionValue(node['emptyMessage'], ctx) as UsageBoardProps['emptyMessage'],
			}),
	},
	{
		name: 'ChecklistProgress',
		category: 'composite',
		tags: ['checklist', 'progress'],
		knownKeys: ['items', 'title'],
		render: ({ node, ctx }) =>
			createElement(ChecklistProgress, {
				items: resolveExpressionValue(node['items'], ctx) as ChecklistProgressProps['items'],
				title: resolveExpressionValue(node['title'], ctx) as ChecklistProgressProps['title'],
			}),
	},
	{
		name: 'GroupedBadges',
		category: 'composite',
		tags: ['badges', 'group'],
		knownKeys: ['items', 'maxPerGroup'],
		render: ({ node, ctx }) =>
			createElement(GroupedBadges, {
				items: resolveExpressionValue(node['items'], ctx) as GroupedBadgesProps['items'],
				maxPerGroup: resolveExpressionValue(node['maxPerGroup'], ctx) as GroupedBadgesProps['maxPerGroup'],
			}),
	},
];

export default [...createShowcaseLibEntries(), ...entries];
