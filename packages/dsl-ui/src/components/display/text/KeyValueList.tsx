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
export function KeyValueList({ items, ariaLabel }: KeyValueListProps) {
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

	return (
		// One grid for the whole list: the `auto` label column is as wide as the longest label, for every row.
		<dl aria-label={ariaLabel || undefined} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
			{kept.map((item, index) => (
				<React.Fragment key={index}>
					<dt className="text-muted">{item.label}</dt>
					<dd className={`m-0 min-w-0 text-content ${item.breakAll === true ? 'break-all' : 'break-words'}${item.mono === true ? ' font-mono' : ''}`}>{item.node !== undefined && item.node !== null ? item.node : item.value}</dd>
				</React.Fragment>
			))}
		</dl>
	);
}
