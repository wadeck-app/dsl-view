// Pure logic of UsageBoard: validate rows, derive a state from numbers, group and order. No React, no markup: node:test covers it.
// Business components hold logic only (rule `dsl-renderer/no-styling-in-business`); everything drawn is a dsl-ui component or a fork.
import type { MeterTone } from '../dsl-forks/targetMeterModel.ts';

export interface UsageRow {
	label: string;
	used: number;
	limit: number;
	/** A soft goal below the limit: crossing it is a warning, crossing the limit is an alarm. */
	target?: number;
	group?: string;
}

export type UsageState = 'ok' | 'near' | 'over';

export interface UsageItem {
	row: UsageRow;
	state: UsageState;
	tone: MeterTone;
	/** Used part of the limit, rounded, may exceed 100. */
	percent: number;
	/** The fill value, never above the limit (going over is said by `state`, not by an out-of-range bar). */
	fillValue: number;
}

export interface UsageGroup {
	title: string;
	items: UsageItem[];
}

export const NO_GROUP = 'Other';

const isRow = (raw: unknown): raw is UsageRow => {
	if (typeof raw !== 'object' || raw === null) {
		return false;
	}
	const row = Object.fromEntries(Object.entries(raw));
	return typeof row.label === 'string' && row.label !== '' && Number.isFinite(row.used) && (row.used as number) >= 0 && Number.isFinite(row.limit) && (row.limit as number) > 0;
};

/** Valid rows, and one sentence per rejected one (index and what to fix). The caller reports the sentences; nothing is dropped silently. */
export function validateRows(raw: unknown): { rows: UsageRow[]; problems: string[] } {
	if (!Array.isArray(raw)) {
		return { rows: [], problems: [`rows must be a list of { label, used, limit }, got ${raw === undefined ? 'nothing' : typeof raw}.`] };
	}
	const rows: UsageRow[] = [];
	const problems: string[] = [];
	raw.forEach((candidate, index) => {
		if (isRow(candidate)) {
			rows.push(candidate);
		} else {
			problems.push(`row ${index} skipped: it needs a non-empty label, used >= 0 and limit > 0 (got ${JSON.stringify(candidate)}).`);
		}
	});
	return { rows, problems };
}

export function deriveItem(row: UsageRow): UsageItem {
	const state: UsageState = row.used > row.limit ? 'over' : row.target !== undefined && row.used >= row.target ? 'near' : 'ok';
	const tone: MeterTone = state === 'over' ? 'danger' : state === 'near' ? 'warning' : 'success';
	return { row, state, tone, percent: Math.round((row.used / row.limit) * 100), fillValue: Math.min(row.used, row.limit) };
}

/** Groups in order of first appearance; inside a group the most loaded row comes first (what needs a look is on top). */
export function groupByPressure(rows: UsageRow[]): UsageGroup[] {
	const groups = new Map<string, UsageItem[]>();
	for (const row of rows) {
		const title = row.group !== undefined && row.group !== '' ? row.group : NO_GROUP;
		groups.set(title, [...(groups.get(title) ?? []), deriveItem(row)]);
	}
	return [...groups].map(([title, items]) => ({ title, items: items.sort((a, b) => b.row.used / b.row.limit - a.row.used / a.row.limit) }));
}

export const STATE_LABEL: Record<UsageState, string> = { ok: 'OK', near: 'Past target', over: 'Over limit' };

/** "12 of 20 GB (60%)", with the unit omitted when there is none. */
export function formatUsage(item: UsageItem, unit: string | undefined): string {
	const suffix = unit !== undefined && unit !== '' ? ` ${unit}` : '';
	return `${item.row.used} of ${item.row.limit}${suffix} (${item.percent}%)`;
}
