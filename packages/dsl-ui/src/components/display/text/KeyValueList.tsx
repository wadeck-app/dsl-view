import React from 'react';

import { reportAuthoringError } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { show } from '../charts/sparkline.js';

export interface KeyValueItem {
	label: string;
	/** Shown as it is: a number is not formatted. */
	value?: string | number;
	/** Code only: a component shown as the value (a date with its tooltip, a badge). It replaces `value`; give one of the two. */
	node?: React.ReactNode;
	/** Monospace value, for ids and hashes. */
	mono?: boolean;
	/** The value wraps anywhere instead of overflowing, for a long hash or path. Without it the value wraps on words only. */
	breakAll?: boolean;
}

export interface KeyValueListProps {
	/** The pairs, in order. An item without a label or without a string or finite number value (or a `node`) is dropped, with one development error. */
	items: KeyValueItem[];
	/**
	 * The list's accessible name. Named `ariaLabel` because the entries generator skips `aria-*` props.
	 */
	ariaLabel?: string;
	/**
	 * `columns`: labels beside values, the label column capped at 40% of the list. `stacked`: each value on its own line under its
	 * label, for long labels or values in a narrow panel. @default 'columns'
	 */
	layout?: 'columns' | 'stacked';
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function isUsable(raw: unknown): raw is KeyValueItem {
	if (!isRecord(raw)) {
		return false;
	}
	const valueOk = React.isValidElement(raw['node']) || typeof raw['value'] === 'string' || (typeof raw['value'] === 'number' && Number.isFinite(raw['value']));
	return typeof raw['label'] === 'string' && raw['label'] !== '' && valueOk;
}

/**
 * A two-column list of label and value for a details panel (a build's name, id, commit): a description list in one grid, so the
 * label column has the same width for every row. Several values, read only, no copy button.
 * For ONE labelled value, or a value to copy, use FieldReadOnly; for rows of records with many columns, use DataTable.
 *
 * @registryCategory atomic
 * @registryTags list key-value details
 */
export function KeyValueList({ items, ariaLabel, layout }: KeyValueListProps) {
	if (!Array.isArray(items)) {
		reportAuthoringError(`[KeyValueList] items must be a list of { label, value }, got ${show(items)}. Nothing is shown.`);
		return null;
	}
	const kept = items.filter(isUsable);
	if (kept.length < items.length) {
		const dropped = items.flatMap((raw, i) => (isUsable(raw) ? [] : [`items[${i}] = ${show(raw)}`]));
		reportAuthoringError(`[KeyValueList] ${dropped.join(', ')} dropped: each item needs a non-empty string label and a string or finite number value (or a node).`);
	}
	if (kept.length === 0) {
		if (items.length === 0) {
			reportAuthoringError('[KeyValueList] items is empty: nothing is shown. Give at least one { label, value }, or do not render the list.');
		}
		return null;
	}

	if (layout !== undefined && layout !== 'columns' && layout !== 'stacked') {
		reportAuthoringError(`[KeyValueList] layout must be "columns" or "stacked", got ${show(layout)}. "columns" is used.`);
	}
	const stacked = layout === 'stacked';

	const label = (item: KeyValueItem) => <dt className="min-w-0 text-muted [overflow-wrap:anywhere]">{item.label}</dt>;
	const value = (item: KeyValueItem) => (
		<dd className={`m-0 min-w-0 text-content ${item.breakAll === true ? 'break-all' : 'break-words'}${item.mono === true ? ' font-mono' : ''}`}>{item.node !== undefined && item.node !== null ? item.node : item.value}</dd>
	);

	if (stacked) {
		return (
			<dl aria-label={ariaLabel || undefined} className="flex flex-col gap-3 text-sm">
				{kept.map((item, index) => (
					<div key={index} className="min-w-0">
						{label(item)}
						{value(item)}
					</div>
				))}
			</dl>
		);
	}

	return (
		// One grid for the whole list: one label column width for every row. fit-content caps it, so long labels wrap instead of
		// squeezing the values to nothing in a narrow panel.
		<dl aria-label={ariaLabel || undefined} className="grid grid-cols-[fit-content(40%)_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
			{kept.map((item, index) => (
				<React.Fragment key={index}>
					{label(item)}
					{value(item)}
				</React.Fragment>
			))}
		</dl>
	);
}
