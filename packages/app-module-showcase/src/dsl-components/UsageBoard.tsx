import { Badge, HorizontalStack, Section, Text, VerticalStack, type BadgeVariant } from '@wadeck-app/dsl-ui';
import { useEffect, useMemo } from 'react';

import { TargetMeter } from '../dsl-forks/TargetMeter.tsx';
import { reportOnce } from './reportOnce.ts';
import { formatUsage, groupByPressure, STATE_LABEL, validateRows, type UsageRow, type UsageState } from './usageBoardModel.ts';

const STATE_BADGE: Record<UsageState, BadgeVariant> = { ok: 'success', near: 'warning', over: 'danger' };

/**
 * Rows of "used of limit" grouped by section, most loaded first, each with a meter and a status word.
 *
 * What this shows (read it as the recipe for a business component):
 * - It holds LOGIC only (grouping, ordering, the ok/near/over state, the "12 of 20 GB" wording, in `usageBoardModel.ts`). Rule
 *   `dsl-renderer/no-styling-in-business` fails a `<div>`, a `className`, a `style` or a styling import here.
 * - Every pixel comes from dsl-ui (`Section`, `Text`, `Badge`, `VerticalStack`, `HorizontalStack`) or from the fork `TargetMeter`, the one thing
 *   dsl-ui cannot draw. Business -> fork is the allowed direction; the fork never imports this file.
 * - The state is also written as a Badge word: colour is never the only signal.
 * - A bad row is skipped AND reported once (`reportOnce`), never dropped silently.
 * - No `fetch`, no URL access (`no-glue-in-business`): the view declares the source and hands the rows in as `rows`.
 *
 * @registryCategory composite
 * @registryTags usage meter board
 */
export function UsageBoard({ rows, unit, emptyMessage = 'Nothing to show.' }: UsageBoardProps) {
	const { valid, problems } = useMemo(() => {
		const checked = validateRows(rows);
		return { valid: checked.rows, problems: checked.problems };
	}, [rows]);
	useEffect(() => {
		for (const problem of problems) {
			reportOnce(`[UsageBoard] ${problem}`);
		}
	}, [problems]);
	const groups = useMemo(() => groupByPressure(valid), [valid]);
	if (groups.length === 0) {
		return <Text text={emptyMessage} tone="muted" />;
	}
	return (
		<VerticalStack gap="gap-6">
			{groups.map((group) => (
				<Section key={group.title} title={group.title} level={3} count={group.items.length}>
					<VerticalStack gap="gap-3">
						{group.items.map((item) => (
							<VerticalStack key={item.row.label} gap="gap-1">
								<HorizontalStack gap="gap-2" align="items-center" justify="justify-between">
									<Text text={item.row.label} weight="medium" />
									<HorizontalStack gap="gap-2" align="items-center">
										<Text text={formatUsage(item, unit)} tone="muted" size="sm" />
										<Badge label={STATE_LABEL[item.state]} variant={STATE_BADGE[item.state]} />
									</HorizontalStack>
								</HorizontalStack>
								<TargetMeter
									ariaLabel={item.row.label}
									value={item.fillValue}
									max={item.row.limit}
									target={item.row.target}
									tone={item.tone}
									valueText={`${formatUsage(item, unit)}, ${STATE_LABEL[item.state]}`}
								/>
							</VerticalStack>
						))}
					</VerticalStack>
				</Section>
			))}
		</VerticalStack>
	);
}

export interface UsageBoardProps {
	/** The rows: `{ label, used, limit, target?, group? }`. A malformed row is skipped and reported once. */
	rows: UsageRow[];
	/** Unit written after the numbers ("GB"). */
	unit?: string;
	/** What is shown when there is no valid row. */
	emptyMessage?: string;
}
