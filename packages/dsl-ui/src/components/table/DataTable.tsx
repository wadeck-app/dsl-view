/**
 * DataTable - generic, domain-agnostic tabular data component.
 *
 * IN SCOPE:
 *   - Rendering rows, columns, sorting, pagination state
 *   - Generic column formats: datetime, date, time, bytes, ms
 *   - A registry for app-specific formats (registerColumnFormat in ./columnFormats.ts)
 *   - Filter context (DataTableFilterCtx) for generic filter components
 *   - Selection and batch actions
 *   - Expansion rows
 *
 * OUT OF SCOPE - do NOT add these here:
 *   - App-specific column formats (e.g. "expiry countdown", "revoked badge", HTTP method/status swatches)
 *     -> the app registers them with registerColumnFormat, or keeps them in its own ColumnHelpers
 *     (e.g. WdriveColumnHelpers in dsl-ui-wdrive)
 *   - Business logic or domain knowledge (see "Scope of dsl-ui" in .claude/guiding-principles.md)
 *   - Formatting that encodes app state (e.g. "Auto-deletes in N days" is wdrive-specific)
 */
import { ChevronDown, ChevronRight, ChevronUp, ChevronsUpDown, Loader2 } from 'lucide-react';
import React, { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';

import { Button } from '../controls/buttons/_Button.js';
import { IconButton } from '../controls/buttons/IconButton.js';
import { Checkbox } from '../controls/toggles/Checkbox.js';
import { Badge } from '../display/labels/Badge.js';
import { Skeleton } from '../display/feedback/Skeleton.js';
import { BADGE_VARIANTS } from '../display/labels/Badge.js';
import type { BadgeVariant } from '../display/labels/Badge.js';
import { iconByName } from '../display/icons/iconByName.js';
import { AppLink } from '../navigation/AppLink.js';
import { Tooltip } from '../overlay/Tooltip.js';
import { getDefaultDateFormatter, useDateFormat } from '@dsl-ui/dates/DateFormatContext.js';
import type { DateFormatter, DateInput, DatePart, DateStyle } from '@dsl-ui/dates/dateFormatter.js';
import { formatBytes } from '@dsl-ui/utils/format/formatBytes.js';
import { buildLinkPath } from '@dsl-ui/utils/format/linkTarget.js';
import { isNestedInteractive } from '@dsl-ui/utils/dom/nestedInteractive.js';
import { RouterContext } from '@dsl-ui/RouterContext.js';
import { reportAuthoringError, reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { fillTemplate, fillTextTemplate } from '@dsl-ui/utils/format/templatedPath.js';
import { fillClasses } from '@dsl-ui/utils/colors/fillClasses.js';
import { classFor } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';
import { useOverflowsY } from '@dsl-ui/utils/dom/useOverflowsY.js';
import { useScrollEdges } from '@dsl-ui/utils/dom/useScrollEdges.js';
import type { ScrollEdges } from '@dsl-ui/utils/dom/useScrollEdges.js';

import { BATCH_BAR_FLOATING, BATCH_BAR_INLINE, BatchActionsBar } from './_BatchActionsBar.js';
import { getColumnFormat, registeredColumnFormatNames } from './columnFormats.js';
import type { ColumnFormatRenderer } from './columnFormats.js';

// Local alias matching dsl-engine's DslRawNode = Record<string, unknown>
type DslRawNode = Record<string, unknown>;

export type SortDir = 'asc' | 'desc';

// Built-in column value formats, rendered by formatValue. App-specific formats are registered with registerColumnFormat.
export type ColumnValueFormat = 'datetime' | 'date' | 'time' | 'bytes' | 'ms';
export type ColumnFormat = ColumnValueFormat;

// --- Filter context -----------------------------------------------------------

// A custom filter predicate, registered by a filter component that needs row-shape-specific
// logic (e.g. HideMetaToggle's `path.startsWith('/admin/logs')` check) that DataTable itself
// must not know about (see the header comment's OUT OF SCOPE list).
export type DataTableFilterPredicate = (row: Record<string, unknown>, value: unknown) => boolean;

interface DataTableFilterState {
	filters: Record<string, unknown>;
	setFilter: (key: string, value: unknown) => void;
	/** Registers a custom predicate for one filter key, consulted before the generic branches. */
	registerFilterPredicate?: (key: string, predicate: DataTableFilterPredicate) => void;
	/** This DataTable's own `id` prop - lets a filter component namespace its own URL persistence. */
	tableId?: string;
}

export const DataTableFilterCtx = createContext<DataTableFilterState | null>(null);

export function useDataTableFilter() {
	return useContext(DataTableFilterCtx);
}

// --- Selection context --------------------------------------------------------

interface DataTableSelectionState {
	selectedIds: string[];
	/** The selected rows themselves, in table order. */
	rows: Array<Record<string, unknown>>;
	/** How many rows are selected. */
	count: number;
	/** How many rows the table holds. */
	total: number;
	toggleRow: (id: string) => void;
	toggleAll: (allIds: string[]) => void;
	clearSelection: () => void;
}

export const DataTableSelectionCtx = createContext<DataTableSelectionState | null>(null);

export function useDataTableSelection(): DataTableSelectionState | null {
	return useContext(DataTableSelectionCtx);
}

// --- Formatting helpers -------------------------------------------------------


/** What a column's `render` and `cellTitle` are given besides the row: the formatter of the date settings. */
export interface ColumnRenderContext {
	dates: DateFormatter;
}

const DATE_PARTS: Readonly<Record<string, DatePart>> = { datetime: 'datetime', date: 'date', time: 'time' };
const DATE_STYLES: Readonly<Record<DateStyle, DateStyle>> = { short: 'short', medium: 'medium', long: 'long' };

// A text or a number goes to the formatter as it is; anything else is shown as its text (the formatter warns once about it).
function asDateInput(val: unknown): DateInput {
	return typeof val === 'number' || val instanceof Date ? val : String(val);
}

function formatValue(val: unknown, format: ColumnValueFormat | undefined, dateStyle: DateStyle = 'short', dates: DateFormatter = getDefaultDateFormatter()): string {
	if (val === null || val === undefined) {
		return '';
	}
	switch (format) {
		case 'datetime':
		case 'date':
		case 'time':
			// An empty cell stays empty (it is not an invalid date).
			return val === '' ? '' : dates.format(asDateInput(val), dateStyle, DATE_PARTS[format]);
		case 'bytes':
			return formatBytes(Number(val));
		case 'ms':
			return `${val}ms`;
		// violations-suppress: ts/no-switch-default-break explicit fallback stringify - not a silent no-op
		default:
			return String(val);
	}
}

// The exact instant, as the tooltip of a date cell. No tooltip for an empty cell.
function exactTitle(val: unknown, dates: DateFormatter): string | undefined {
	return val === null || val === undefined || val === '' ? undefined : dates.exact(asDateInput(val));
}

function applyFilters<T extends Record<string, unknown>>(
	row: T,
	filterState: Record<string, unknown>,
	predicates: Record<string, DataTableFilterPredicate>
): boolean {
	for (const [key, value] of Object.entries(filterState)) {
		if (value === 'all' || value === undefined || value === null) {
			continue;
		}
		// A registered custom predicate (e.g. HideMetaToggle's path-based rule) takes priority
		// over the generic branches below - it owns row-shape knowledge DataTable itself must not.
		const customPredicate = predicates[key];
		if (customPredicate) {
			if (!customPredicate(row, value)) {
				return false;
			}
			continue;
		}
		if (Array.isArray(value)) {
			if (value.length > 0 && !value.includes(row[key])) {
				return false;
			}
		} else if (typeof value === 'string') {
			// Exact-match filter. A rule that is not an equality (an HTTP status family such as "4xx") is owned by the
			// app: its filter component registers a predicate for the key (registerFilterPredicate).
			if (String(row[key] ?? '') !== value) {
				return false;
			}
		}
	}
	return true;
}

// --- YAML column normalization ------------------------------------------------
// Converts raw YAML column defs (from DSL entries) to proper TableColumn objects.
// A raw YAML column may look like: { field: 'title', label: 'Title' }
// or an actions column: { type: 'actions', items: [{ label: 'Edit', action: 'openEdit' }] }
//
// The interfaces below are the SOURCE OF TRUTH for the keys a YAML column may carry: the build tooling
// derives the unknown-key check from them (@itemKeys on DataTableProps.columns), so a key added here is
// accepted by the compiler and a key not listed here is an error instead of a silent no-op.


const COLUMN_FORMATS: readonly ColumnFormat[] = ['datetime', 'date', 'time', 'bytes', 'ms'];

/** A data column authored in YAML. */
export interface DataTableColumnSpec {
	/** Row field shown in this column. `key` is an accepted alias. */
	field?: string;
	key?: string;
	label?: string;
	/** Fixed width in Tailwind spacing units (48 = 12rem). Implies no wrapping. */
	width?: number;
	/** Single line cut with an ellipsis; the full text is the cell's tooltip. */
	truncate?: boolean;
	/** Single line, never wrapped (a long value widens the column instead of breaking mid-word). */
	nowrap?: boolean;
	/** Where a long value may break: `anywhere` (default, for identifiers, hashes, paths) or `words` (between words, for sentences and commands). */
	wrap?: 'anywhere' | 'words';
	mono?: boolean;
	muted?: boolean;
	/** Click-to-sort header. */
	sortable?: boolean;
	/** datetime | date | time | bytes | ms, or a format the app registered with registerColumnFormat. Dates follow the date settings (`DateFormatProvider`) and carry the exact timestamp as their tooltip. */
	format?: string;
	/** Length of a `datetime | date | time` cell: `short` (default, 24/10/2026, 18:38) | `medium` | `long`. */
	dateStyle?: 'short' | 'medium' | 'long';
	/** Shows the value as a Badge: map of cell value to badge variant (default | primary | success | warning | danger | info). Values not in the map stay plain text. */
	badge?: Record<string, string>;
	/**
	 * With `badge`: an icon inside the badge, by cell value (`{ failed: alert-triangle, completed: check }`, icon names of display/icons/iconByName).
	 * A value without an entry gets a badge without icon; a value that `badge` does not map stays plain text, icon or not.
	 */
	badgeIcon?: Record<string, string>;
	/**
	 * With `badge`: the tooltip of each badge (the dsl-ui Tooltip) from a text template, `{field}` filled from the row without encoding
	 * (`{reason}`, `Failed at {failedAt}`). A row whose placeholder has no usable value gets no tooltip, silently: it is cosmetic.
	 * Distinct from `title`, which wraps the whole cell: with both, the badge has its own tooltip inside the cell's.
	 */
	badgeTitle?: string;
	/**
	 * Makes the cell value a link to this template, `{field}` filled from the row and percent-encoded
	 * (`/modules/queue/history?event={event}`). A row whose placeholder has no value shows the plain value and an error is logged once.
	 */
	href?: string;
	/** `href` is a full http(s)/mailto URL opened in a new tab (placeholders are still encoded). */
	external?: boolean;
	/**
	 * Tooltip (the dsl-ui Tooltip wrapping the cell content) from a text template, `{field}` filled from the row without encoding
	 * (`{lastSeenAt}`, `Last seen {lastSeenAt} by {worker}`). A placeholder with no usable value means no tooltip, silently:
	 * it is cosmetic. An explicit title wins over the one `truncate` derives from the cell text. A `title` is not reachable
	 * from the keyboard: never put essential information only there.
	 */
	title?: string;
}

/**
 * An icon-only link column authored in YAML (`type: link`): the way to open a detail page without making the whole row
 * clickable. It stays a real anchor (middle-click, new tab, copy link) and goes through the router without a page load.
 */
export interface DataTableLinkColumnSpec {
	type: 'link';
	/** Target template, `{field}` filled from the row and percent-encoded (`/modules/flow/executions/{executionId}`). */
	to: string;
	/** Accessible name and tooltip of the icon-only link. */
	label?: string;
	/** Icon name from the vocabulary of display/icons/iconByName (external-link by default). */
	icon?: string;
	/** `start` puts the link right after the expansion chevron (before the data columns), `end` (default) keeps its place in the list. */
	position?: 'start' | 'end';
	/** `to` is a full http(s)/mailto URL opened in a new tab. */
	external?: boolean;
	width?: number;
}

/** One button of an actions column authored in YAML. */
export interface DataTableActionItemSpec {
	label: string;
	action: string;
	variant?: string;
	/** Row field: shown when truthy; `!field`: shown when falsy. */
	condition?: string;
	/** Row field: available when truthy; `!field`: available when falsy. The button stays shown but off for the other rows. */
	enabledWhen?: string;
	/** Why the button is off for a row (its tooltip). Default "Not available for this row". */
	disabledReason?: string;
	/**
	 * Icon name (rocket, rotate-ccw, play, trash, archive, send, pencil, ...: the vocabulary of display/icons/iconByName).
	 * The button becomes icon-only; `label` stays its accessible name and tooltip.
	 */
	icon?: string;
}

/** A row-actions column authored in YAML (`type: actions`). */
export interface DataTableActionsColumnSpec {
	type: 'actions';
	items?: DataTableActionItemSpec[];
	width?: number;
}

// Keys normalizeColumn also accepts on a hand-built column object (not authored in YAML).
const NON_YAML_COLUMN_KEYS = ['render', 'isActions', 'actions'];

// MUST list the same keys as DataTableColumnSpec / DataTableActionsColumnSpec / DataTableActionItemSpec: a test
// compares them with what the build tooling extracts from those interfaces.
export const DATA_TABLE_COLUMN_KEYS = ['field', 'key', 'label', 'width', 'truncate', 'nowrap', 'wrap', 'mono', 'muted', 'sortable', 'format', 'dateStyle', 'badge', 'badgeIcon', 'badgeTitle', 'href', 'external', 'title'] as const;
export const DATA_TABLE_ACTIONS_COLUMN_KEYS = ['type', 'items', 'width'] as const;
export const DATA_TABLE_LINK_COLUMN_KEYS = ['type', 'to', 'label', 'icon', 'position', 'external', 'width'] as const;
export const DATA_TABLE_ACTION_ITEM_KEYS = ['label', 'action', 'variant', 'condition', 'enabledWhen', 'disabledReason', 'icon'] as const;

type RawYamlColumn = Partial<DataTableColumnSpec> &
	Partial<Omit<DataTableActionsColumnSpec, 'type'>> &
	Partial<Omit<DataTableLinkColumnSpec, 'type'>> & {
		type?: string;
		render?: (row: Record<string, unknown>) => React.ReactNode;
		isActions?: boolean;
		actions?: unknown[];
	};

// The memoised normalisation can re-run when the page re-resolves its props: report each distinct problem once.
const reported = new Set<string>();
// A row button is busy when its own row (or a batch call, `*`) is in flight for that action. Without per-row
// information for the action (e.g. a host that only passes `actionPending`), every row of the action is busy.
function isRowActionPending(
	action: string,
	row: Record<string, unknown>,
	actionPending: Record<string, boolean> | undefined,
	actionPendingRows: Record<string, string[]> | undefined
): boolean {
	const pendingRowIds = actionPendingRows?.[action];
	if (pendingRowIds) {
		return pendingRowIds.includes('*') || pendingRowIds.includes(String(row['id'] ?? ''));
	}
	return actionPending?.[action] === true;
}

function warnOnce(message: string): void {
	if (reported.has(message)) {
		return;
	}
	reported.add(message);
	console.error(message);
}

function describeKeys(keys: readonly string[]): string {
	return [...keys].sort().join(', ');
}

// A key DataTable ignores is an authoring mistake: say so once per column definition, naming the column.
function warnUnsupportedColumnKeys(col: Record<string, unknown>, index: number): void {
	const isActions = col['type'] === 'actions' || col['isActions'];
	const isLink = col['type'] === 'link';
	const allowed: readonly string[] = isLink ? DATA_TABLE_LINK_COLUMN_KEYS : isActions ? DATA_TABLE_ACTIONS_COLUMN_KEYS : DATA_TABLE_COLUMN_KEYS;
	const where = typeof col['field'] === 'string' ? `"${col['field']}"` : `#${index}`;
	for (const key of Object.keys(col)) {
		if (allowed.includes(key) || NON_YAML_COLUMN_KEYS.includes(key)) {
			continue;
		}
		const hint = key === '$type' && col[key] === 'actions' ? ' Actions columns are written `type: actions` (no `$`).' : '';
		reportAuthoringError(
			`[DataTable] column ${where}: unknown key "${key}" is ignored.${hint} Supported keys for ${isLink ? 'a link' : isActions ? 'an actions' : 'a data'} column: ${describeKeys(allowed)}.`
		);
	}
	if (isActions && Array.isArray(col['items'])) {
		(col['items'] as unknown[]).forEach((item, i) => {
			if (!item || typeof item !== 'object') {
				return;
			}
			for (const key of Object.keys(item)) {
				if (!(DATA_TABLE_ACTION_ITEM_KEYS as readonly string[]).includes(key)) {
					reportAuthoringError(
						`[DataTable] actions column ${where}, item #${i}: unknown key "${key}" is ignored. Supported keys: ${describeKeys(DATA_TABLE_ACTION_ITEM_KEYS)}.`
					);
				}
			}
		});
	}
}

function badgeVariantFor(value: unknown, map: Record<string, string>, where: string): BadgeVariant | undefined {
	const variant = map[String(value ?? '')];
	if (variant === undefined) {
		return undefined;
	}
	if (!(BADGE_VARIANTS as readonly string[]).includes(variant)) {
		reportAuthoringError(`[DataTable] column ${where}: badge variant "${variant}" is not one of ${BADGE_VARIANTS.join(', ')}; showing the neutral variant.`);
		return 'default';
	}
	return variant as BadgeVariant;
}

// A data cell that is a link reads as one without shouting in a dense table.
const DATA_LINK_CLASSES =
	'text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-solid)] rounded-sm';
const ICON_LINK_CLASSES =
	'inline-flex h-6 w-6 items-center justify-center rounded text-muted transition-colors hover:bg-bg-secondary hover:text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-solid)]';

// `type: link` column: an icon-only anchor per row. The accessible name is the label (also the tooltip).
function normalizeLinkColumn<T extends Record<string, unknown>>(col: RawYamlColumn, index: number): TableColumn<T> {
	const where = `link column #${index}`;
	const template = col.to;
	if (typeof template !== 'string' || template === '') {
		reportAuthoringError(`[DataTable] ${where}: a link column needs \`to\` (a path template such as /modules/flow/executions/{executionId}).`);
	}
	if (col.label === undefined || col.label === '') {
		reportAuthoringError(`[DataTable] ${where}: a link column needs a \`label\`, it is the accessible name of the icon-only link. Using "Open".`);
	}
	const label = col.label || 'Open';
	const external = col.external === true;
	const icon = iconByName(col.icon, `DataTable ${where}`);
	return {
		key: `_link_${index}`,
		label,
		width: col.width,
		isLink: true,
		linkPosition: col.position === 'start' ? 'start' : 'end',
		render: row => {
			if (typeof template !== 'string' || template === '') {
				return null;
			}
			const link = buildLinkPath(template, row, external);
			if (!link.href) {
				reportAuthoringError(`[DataTable] ${where}: link not rendered: ${link.problem}.`);
				return null;
			}
			return (
				// The label is already the link's accessible name: the tooltip only shows it, it does not describe the link again.
				<Tooltip content={label} describe={false}>
					<AppLink href={link.href} external={external} aria-label={label} className={ICON_LINK_CLASSES} onClick={e => e.stopPropagation()}>
						{icon}
					</AppLink>
				</Tooltip>
			);
		},
	};
}

// Used when a column is rendered outside DataTable (a test, a custom table): the documented default date formatter.
const DEFAULT_RENDER_CONTEXT = (): ColumnRenderContext => ({ dates: getDefaultDateFormatter() });

function normalizeColumn<T extends Record<string, unknown>>(col: RawYamlColumn, index = 0): TableColumn<T> {
	// Already a proper TableColumn (has render function)
	if (typeof col.render === 'function') {
		return col as unknown as TableColumn<T>;
	}
	warnUnsupportedColumnKeys(col, index);
	// Actions column
	if (col.type === 'actions' || col.isActions) {
		// An item that is not an object (`items: [null]`) cannot be rendered: drop it and say so, rather than crash the table.
		const actions = ((col.items ?? col.actions ?? []) as unknown[])
			.filter((item, i) => {
				const valid = item !== null && typeof item === 'object';
				if (!valid) {
					reportAuthoringError(`[DataTable] actions column #${index}, item #${i}: ignored, an action item must be an object with a label and an action (got ${JSON.stringify(item)}).`);
				}
				return valid;
			})
			.map((item, i) => {
				const def = item as ActionDef<T>;
				// YAML can only name an icon: resolve it here. A hand-built ActionDef already carries a React node.
				return typeof def.icon === 'string' ? { ...def, icon: iconByName(def.icon, `DataTable actions column #${index}, item #${i}`, 'h-3 w-3') } : def;
			});
		return {
			key: '_actions',
			label: '',
			isActions: true,
			width: col.width,
			actions,
			render: () => null,
		};
	}
	// Icon-only link column
	if (col.type === 'link') {
		return normalizeLinkColumn<T>(col, index);
	}
	// Plain field column
	const field = col.field ?? col.key ?? '';
	const where = `"${field || index}"`;
	let format: ColumnFormat | undefined;
	// An app-registered format (registerColumnFormat) renders the cell itself; the built-in ones go through formatValue.
	let customFormat: ColumnFormatRenderer | undefined;
	if (col.format !== undefined) {
		if ((COLUMN_FORMATS as readonly string[]).includes(col.format)) {
			format = col.format as ColumnFormat;
		} else {
			customFormat = getColumnFormat(col.format);
			if (!customFormat) {
				const registeredNames = registeredColumnFormatNames();
				const supported = [...COLUMN_FORMATS, ...registeredNames].join(', ');
				reportAuthoringError(
					`[DataTable] column ${where}: unknown format "${col.format}" is ignored. Supported formats: ${supported}. ` +
						`An app-specific format must be registered with registerColumnFormat before the page renders.`
				);
			}
		}
	}
	const isDateFormat = format === 'datetime' || format === 'date' || format === 'time';
	if (col.dateStyle !== undefined && !isDateFormat) {
		reportAuthoringMistake(`[DataTable] column ${where}: dateStyle has no effect without format: datetime, date or time.`);
	}
	const dateStyle = classFor('DataTable', `column ${where} dateStyle`, col.dateStyle, DATE_STYLES, 'short') as DateStyle;
	const badge = col.badge;
	if (badge === undefined && col.badgeIcon !== undefined) {
		reportAuthoringMistake(`[DataTable] column ${where}: badgeIcon has no effect without badge.`);
	}
	if (badge === undefined && col.badgeTitle !== undefined) {
		reportAuthoringMistake(`[DataTable] column ${where}: badgeTitle has no effect without badge.`);
	}
	let badgeIcon: Record<string, string> | undefined;
	if (col.badgeIcon !== undefined) {
		if (col.badgeIcon !== null && typeof col.badgeIcon === 'object' && !Array.isArray(col.badgeIcon)) {
			badgeIcon = col.badgeIcon;
		} else {
			reportAuthoringError(`[DataTable] column ${where}: \`badgeIcon\` must be a map of cell value to icon name ({ failed: alert-triangle }), got ${JSON.stringify(col.badgeIcon)}; no icon.`);
		}
	}
	const badgeTitleTemplate = col.badgeTitle;
	if (badgeTitleTemplate !== undefined && typeof badgeTitleTemplate !== 'string') {
		reportAuthoringError(`[DataTable] column ${where}: \`badgeTitle\` must be a text template such as "{reason}", got ${JSON.stringify(badgeTitleTemplate)}; no badge tooltip.`);
	}
	const renderValue = (row: T, ctx: ColumnRenderContext): React.ReactNode => {
		const value = row[field];
		if (badge) {
			const variant = badgeVariantFor(value, badge, where);
			// Unmapped values stay plain text: a badge would claim a status the page never declared.
			if (variant) {
				const iconKey = String(value ?? '');
				const icon = badgeIcon && Object.prototype.hasOwnProperty.call(badgeIcon, iconKey) ? badgeIcon[iconKey] : undefined;
				const title = typeof badgeTitleTemplate === 'string' ? fillTextTemplate(badgeTitleTemplate, row) : undefined;
				return <Badge label={String(value)} variant={variant} tone="subtle" icon={icon} title={title} />;
			}
		}
		if (customFormat) {
			return customFormat(value, row);
		}
		if (format) {
			return formatValue(value, format as ColumnValueFormat, dateStyle, ctx.dates);
		}
		return String(value ?? '');
	};
	const hrefTemplate = col.href;
	const external = col.external === true;
	const render = (row: T, ctx: ColumnRenderContext = DEFAULT_RENDER_CONTEXT()): React.ReactNode => {
		const content = renderValue(row, ctx);
		if (hrefTemplate === undefined) {
			return content;
		}
		const link = buildLinkPath(hrefTemplate, row, external);
		if (!link.href) {
			// A link that cannot be built shows the plain value: a dead anchor would hide the authoring mistake.
			reportAuthoringError(`[DataTable] column ${where}: href ignored: ${link.problem}.`);
			return content;
		}
		return (
			<AppLink href={link.href} external={external} className={DATA_LINK_CLASSES} onClick={e => e.stopPropagation()}>
				{content}
			</AppLink>
		);
	};
	const titleTemplate = col.title;
	if (titleTemplate !== undefined && typeof titleTemplate !== 'string') {
		reportAuthoringError(`[DataTable] column ${where}: \`title\` must be a text template such as "{lastSeenAt}", got ${JSON.stringify(titleTemplate)}; no tooltip.`);
	}
	return {
		key: field,
		label: col.label ?? field,
		width: col.width,
		// An explicit title wins; a date cell otherwise carries the exact timestamp.
		cellTitle:
			typeof titleTemplate === 'string'
				? (row: T) => fillTextTemplate(titleTemplate, row)
				: isDateFormat
					? (row: T, ctx: ColumnRenderContext = DEFAULT_RENDER_CONTEXT()) => exactTitle(row[field], ctx.dates)
					: undefined,
		truncate: col.truncate,
		nowrap: col.nowrap,
		wrap: col.wrap,
		mono: col.mono,
		muted: col.muted,
		sortable: col.sortable,
		format,
		dateStyle: isDateFormat ? dateStyle : undefined,
		render,
	};
}

// --- TableColumn<T> and ColumnHelpers<T> --------------------------------------

export interface ActionDef<T extends Record<string, unknown>> {
	label: string;
	/** Row actions render icon-only (via IconButton) when given. Without one, falls back to a
	 * labelled text Button and logs a warning - YAML authoring has no way to express a ReactNode yet. */
	icon?: React.ReactNode;
	variant?: 'primary' | 'danger' | 'danger-outline' | 'ghost' | 'success';
	action: string;
	onClick?: (row: T) => void;
	/** Row-level condition. "field" = show when row[field] truthy. "!field" = show when falsy. */
	condition?: string;
	/** Row-level availability, same grammar as `condition`: the button stays shown but off for the rows that do not qualify. */
	enabledWhen?: string;
	/** Why the button is off for a row (its tooltip). */
	disabledReason?: string;
}

export interface TableColumn<T extends Record<string, unknown>> {
	key: string;
	label: string;
	/** `ctx` carries the date formatter; omitted by a caller outside DataTable, the documented default formatter is used. */
	render: (row: T, ctx?: ColumnRenderContext) => React.ReactNode;
	mono?: boolean;
	/** When true, renders in muted text (text-muted) regardless of format. */
	muted?: boolean;
	format?: ColumnFormat;
	/** Length of a date/time cell (default `short`). */
	dateStyle?: DateStyle;
	width?: number;
	truncate?: boolean;
	/** When true, the cell never wraps (a long value widens the column instead of breaking mid-word). */
	nowrap?: boolean;
	wrap?: 'anywhere' | 'words';
	sortable?: boolean;
	isActions?: boolean;
	actions?: ActionDef<T>[];
	/** Tooltip of a cell, from the column's `title` template. Undefined: no explicit tooltip for this row. */
	cellTitle?: (row: T, ctx?: ColumnRenderContext) => string | undefined;
	/** An icon-only link column (`type: link`): no header text, narrow cell. */
	isLink?: boolean;
	/** Where a link column sits: `start` moves it right after the expansion chevron. */
	linkPosition?: 'start' | 'end';
}

interface TextOptions {
	mono?: boolean;
	muted?: boolean;
	truncate?: boolean;
	width?: number;
}

interface DateOptions {
	format?: 'datetime' | 'date' | 'time';
	dateStyle?: DateStyle;
	width?: number;
}

interface ByteOptions {
	width?: number;
}

interface NumberOptions {
	format?: 'ms';
	width?: number;
}

// @formatter:off
const filtersTopRowClass = 'flex flex-wrap items-center gap-1.5 border-b border-border px-3 py-2';
const theadRowClass = 'border-b border-border text-left text-sm text-muted';
// `fill`: the header cells stay on screen while the rows scroll under them. A row border does not travel with a sticky
// cell, so the line under the header is drawn as an inset shadow of the cell itself. z-10 sits above the rows and below
// the portaled menus and the floating batch bar (z-50). Static strings so Tailwind keeps them.
const stickyHeaderCellClass = 'sticky top-0 z-10 bg-surface shadow-[inset_0_-1px_0_var(--color-border)]';
function headerCellClass(base: string, fills: boolean): string {
	return fills ? `${base} ${stickyHeaderCellClass}` : base;
}
// @formatter:on

export class ColumnHelpers {
	static text<T extends Record<string, unknown>>(key: keyof T & string, label: string, options: TextOptions = {}): TableColumn<T> {
		return {
			key,
			label,
			mono: options.mono,
			muted: options.muted,
			truncate: options.truncate,
			width: options.width,
			render: row => String(row[key] ?? ''),
		};
	}

	static date<T extends Record<string, unknown>>(key: keyof T & string, label: string, options: DateOptions = {}): TableColumn<T> {
		const fmt = options.format ?? 'datetime';
		const column: TableColumn<T> = {
			key,
			label,
			format: fmt,
			width: options.width,
			render: (row, ctx) => formatValue(row[key], fmt, options.dateStyle, ctx?.dates),
			cellTitle: (row, ctx) => exactTitle(row[key], ctx?.dates ?? getDefaultDateFormatter()),
		};
		if (options.dateStyle !== undefined) {
			column.dateStyle = options.dateStyle;
		}
		return column;
	}

	static bytes<T extends Record<string, unknown>>(key: keyof T & string, label: string, options: ByteOptions = {}): TableColumn<T> {
		return {
			key,
			label,
			format: 'bytes',
			width: options.width,
			// formatValue keeps a missing size empty instead of printing "0 B", like a YAML `format: bytes` column.
			render: row => formatValue(row[key], 'bytes'),
		};
	}

	static number<T extends Record<string, unknown>>(key: keyof T & string, label: string, options: NumberOptions = {}): TableColumn<T> {
		return {
			key,
			label,
			format: options.format,
			width: options.width,
			render: row => formatValue(row[key], options.format),
		};
	}

	static actions<T extends Record<string, unknown>>(items: ActionDef<T>[]): TableColumn<T> {
		return {
			key: '_actions',
			label: 'Actions',
			isActions: true,
			actions: items,
			render: () => null,
		};
	}
}

// --- DataTable<T> -------------------------------------------------------------

// The scroll cue: a decorative shadow, from the text colour token, at the edge of a box that hides more columns.
const SCROLL_CUE_CLASSES = {
	left: 'pointer-events-none absolute left-0 z-20 w-4 bg-gradient-to-r from-content/15 to-transparent',
	right: 'pointer-events-none absolute right-0 z-20 w-4 bg-gradient-to-l from-content/15 to-transparent',
};
const SCROLL_CUE_PROPS = (side: 'left' | 'right') => ({ 'aria-hidden': true as const, 'data-scroll-cue': side });
// Covers the visible part of the scroll box: above its horizontal scrollbar, left of a vertical one.
function cueStyle(edges: ScrollEdges, side: 'left' | 'right'): React.CSSProperties {
	return { height: edges.height, bottom: edges.scrollbarHeight, ...(side === 'right' ? { right: edges.scrollbarWidth } : {}) };
}

// Placeholder rows shown while the first load is pending; widths vary so the bars read as text rather than a block.
const SKELETON_ROWS = [0, 1, 2, 3, 4];
const SKELETON_WIDTHS = ['70%', '45%', '85%', '60%', '35%'];

export interface DataTableProps<T extends Record<string, unknown>> {
	rows: T[];
	/**
	 * Columns: proper TableColumn objects (ColumnHelpers) or YAML column maps.
	 * @itemKeys DataTableColumnSpec, DataTableActionsColumnSpec, DataTableLinkColumnSpec
	 */
	columns: TableColumn<T>[];
	/**
	 * Shows a loading skeleton instead of the rows and the empty message. Unset, it follows the page: true until the
	 * page's first load of `$sources` has finished, so the table never says "empty" before its data has arrived.
	 * A refetch (filter, page, poll, action reload) keeps the previous rows on screen.
	 * @ctxDefault $initialLoading
	 */
	loading?: boolean;
	/**
	 * A refetch is in flight while the rows are already shown (filter, page, poll, refresh button): they stay, and
	 * after a short delay (so a fast poll never flashes) they dim slightly. Unset, it follows the page.
	 * @ctxDefault $refreshing
	 */
	refreshing?: boolean;
	emptyMessage?: string;
	/**
	 * Called with the action name and the row when a row-action button (`type: actions` column) is clicked.
	 * Defaults to the page's `$actions` handler (ctx.onAction), so `action: <name>` items work without wiring.
	 * @ctxDefault
	 */
	onAction?: (action: string, row: T) => void;
	/** Path template (e.g. `/files/{id}`) interpolated from the clicked row - navigated to via RouterContext. */
	navigateTo?: string;
	/**
	 * Called with the clicked row. Takes precedence over `navigateTo`.
	 *
	 * For a consumer that owns its own navigation and so cannot express the destination as a path
	 * template - a react-router `useNavigate`, or a callback the page passes down. Without it such a
	 * consumer had to give up row clicks altogether.
	 */
	onRowClick?: (row: T) => void;
	/** @slot tag:filter */
	filtersTop?: React.ReactNode;
	/** @slot tag:filter */
	filters?: React.ReactNode;
	id?: string;
	/** The accessible name of the table (`getByRole('table', { name })`, a screen reader's table list): tells tables of one page apart. Without it the table is unnamed. */
	ariaLabel?: string;
	/**
	 * Row field that identifies a row for selection (and the batch action's rows). Default `id`. A row without a value
	 * falls back to its position in `rows` and a warning explains it; two rows with the same value warn too (selecting
	 * one would select both).
	 */
	rowKey?: string;
	/** Sort column key. Empty string means unsorted. */
	sortCol?: string;
	onSortColChange?: (col: string) => void;
	/** 'asc'/'desc' - any other value falls back to 'desc' with a console.warn. */
	sortDir?: SortDir;
	onSortDirChange?: (dir: SortDir) => void;
	/** Static default filter values, merged into filter state on mount. */
	defaultFilters?: Record<string, unknown>;
	expansion?: DslRawNode;
	renderNode?: (node: DslRawNode, ctx: Record<string, unknown>) => React.ReactNode;
	/**
	 * Enable row multi-selection. Click on a row's checkbox toggles that row and makes it the anchor; ctrl/cmd + click does the same (it never
	 * touches the other rows); shift + click (or shift + space on the focused checkbox) sets every row between the anchor and this one, in the
	 * visible order (sorted, filtered), to the state this checkbox takes. The header checkbox selects, or clears, every selectable row.
	 */
	selectable?: boolean;
	/**
	 * A row field that says whether the row can be selected ("actionable" = truthy; "!archived" = falsy, as `expansionCondition`). A row where it is
	 * false keeps a disabled checkbox, is never selected by the header checkbox or a shift range, and drops from the selection when it turns false.
	 * Unset: every row is selectable.
	 */
	selectableCondition?: string;
	/** Tooltip of the disabled checkbox of a row that is not selectable: say why ("Already approved"). Unset: the row's checkbox is disabled without a tooltip. */
	notSelectableReason?: string;
	/** A row field holding the reason of THAT row ("Expired", "Answered on another machine"). It wins over `notSelectableReason` for a row where it holds a text; the table's reason stays the fallback for the other rows. */
	notSelectableReasonField?: string;
	/** Actions available when rows are selected. */
	batchActions?: Array<{
		label: string;
		action: string;
		/** Default `secondary` (neutral). `danger-outline` is the destructive action short of solid red. */
		variant?: 'primary' | 'secondary' | 'neutral' | 'danger' | 'danger-outline' | 'ghost' | 'success';
		/**
		 * Keep the selection after this action instead of clearing it (default: cleared). Use it for an action that asks for
		 * a confirmation: cancelling must not lose the selection. Rows that leave the table are dropped from the selection.
		 */
		keepSelection?: boolean;
		/**
		 * Which selected rows the action applies to: a row field ("archivable" = truthy, "!archivable" = falsy, as a row action
		 * `condition`), or from React a function of the row. Unset: every selected row.
		 */
		appliesTo?: string | ((row: T) => boolean);
		/**
		 * What to do when only some of the selected rows qualify. `all` (default): the action is off, with the reason, so it never
		 * silently skips rows. `some`: it runs on the qualifying rows and the label says how many.
		 */
		mode?: 'all' | 'some';
		/** Replaces the default reason shown while the action is off because of `appliesTo`. */
		disabledReason?: string;
		/**
		 * A choice made in the bar itself (a duration, a scope): the action then shows as a group of one button per option, `label` naming the group.
		 * Choosing one calls the handler with its `id` as `info.optionId`. Without options the action is one button.
		 */
		options?: Array<{ id: string; label: string }>;
		/** More choices of the same action, in a "More..." menu after the buttons. Needs `options`; ids are unique across both lists. */
		moreOptions?: Array<{ id: string; label: string }>;
	}>;
	/**
	 * Called when a batch action is triggered with the selected rows.
	 * Defaults to the page's `$actions` batch handler (ctx.onBatchAction).
	 * @ctxDefault
	 */
	onBatchAction?: (actionName: string, rows: T[], info?: { skipped: T[]; optionId?: string }) => void;
	/**
	 * Actions currently running, by action name. Defaults to the page's `$ctx.$actionPending`: while an action runs,
	 * its batch button is disabled and busy. Row buttons follow `actionPendingRows` when it lists the action, and fall
	 * back to this flag (every row) when it does not.
	 * @ctxDefault $actionPending
	 */
	actionPending?: Record<string, boolean>;
	/**
	 * Row ids with a call in flight, by action name (`*` = a batch call, which covers every row). Defaults to the page's
	 * `$ctx.$actionPendingRows`: only the button of the row being processed is disabled and busy, the other rows stay usable.
	 * @ctxDefault $actionPendingRows
	 */
	actionPendingRows?: Record<string, string[]>;
	/**
	 * Where the batch-actions bar renders when rows are selected.
	 * 'floating' (default): a fixed pill at the bottom of the viewport - never shifts the table.
	 * 'bottom': static, below the table - rows above it never move either way.
	 */
	batchActionsPosition?: 'floating' | 'bottom';
	expansionCondition?: string;
	/**
	 * How many rows may be expanded at once. 'multiple' (default): each row toggles independently.
	 * 'single': opening a row closes the open one (accordion), only when asked for.
	 */
	expansionMode?: 'single' | 'multiple';
	/** Accessible name of a collapsed row's expansion toggle (default "Expand row"); set it to translate the table. */
	expandLabel?: string;
	/** Accessible name of an expanded row's expansion toggle (default "Collapse row"). */
	collapseLabel?: string;
	/** When true, applies font-mono to the entire table area. */
	fontMono?: boolean;
	/**
	 * Takes the height its parent gives it (a dashboard tile) instead of the height of its rows. The filters, the header
	 * row and a 'bottom' batch bar keep their own height; the rows take what is left and scroll inside it, under a header
	 * row that stays on screen. Rows never stretch to share the room: a table shorter than the tile leaves blank space
	 * under its last row. The parent needs a definite height.
	 * @default false
	 */
	fill?: boolean;
	/**
	 * Least width of the table, in rem (`60` = 60rem = 960px at the default font size). A table with many columns otherwise squashes
	 * them to fit its container; with this it keeps that width and scrolls sideways (the edge that hides more columns shows a shadow).
	 * Unset: the table follows its container, as before. Not a number above 0: reported and ignored.
	 */
	minWidth?: number;
}

/**
 * @registryCategory composite
 * @registryTags table
 */
export function DataTable<T extends Record<string, unknown>>({
	rows = [] as unknown as T[],
	columns,
	loading = false,
	refreshing = false,
	emptyMessage = 'No items',
	onAction,
	navigateTo,
	onRowClick,
	filtersTop,
	filters,
	id,
	ariaLabel,
	rowKey = 'id',
	sortCol,
	onSortColChange,
	sortDir,
	onSortDirChange,
	defaultFilters,
	expansion,
	renderNode,
	selectable = false,
	selectableCondition,
	notSelectableReason,
	notSelectableReasonField,
	batchActions = [],
	onBatchAction,
	actionPending,
	actionPendingRows,
	batchActionsPosition = 'floating',
	expansionCondition,
	expansionMode = 'multiple',
	expandLabel = 'Expand row',
	collapseLabel = 'Collapse row',
	fontMono = false,
	fill = false,
	minWidth,
}: DataTableProps<T>) {
	// Ties each expansion toggle (aria-controls) to the panel row it opens.
	const expansionIdBase = `${useId()}-expansion`;
	const dates = useDateFormat();
	// Date cells read the formatter of the date settings; a change of it re-renders the rows (render is called below).
	const renderContext = useMemo<ColumnRenderContext>(() => ({ dates }), [dates]);
	// Normalize columns: accept either proper TableColumn[] (from ColumnHelpers) or raw YAML
	// column defs (from DSL entriesGenerator). This allows declarative YAML to drive DataTable
	// without requiring ColumnHelpers in every call site.
	const normalizedColumns = useMemo(
		() => {
			const normalized = (columns ?? []).map((col, index) => normalizeColumn<T>(col as unknown as RawYamlColumn, index));
			// `position: start` links come first (right after the expansion chevron); the order of the others is kept.
			return [...normalized.filter(c => c.linkPosition === 'start'), ...normalized.filter(c => c.linkPosition !== 'start')];
		},
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[columns]
	);

	// A value that is neither mode used to behave as an accordion without a word: say which ones exist.
	if (expansionMode !== 'single' && expansionMode !== 'multiple') {
		reportAuthoringMistake(`[DataTable] expansionMode "${String(expansionMode)}" is not known: use "multiple" (default, several rows open) or "single" (accordion). Treated as "multiple".`);
	}

	const router = useContext(RouterContext);
	/*
	 * `onRowClick` wins over `navigateTo`, and is checked first on purpose.
	 *
	 * `navigateTo` needs a RouterContext. An app that has not mounted one gets `router?.navigate` -- a
	 * silent no-op, so clicking a row does nothing at all and says nothing about why. A consumer that
	 * already owns its own navigation (react-router's useNavigate, or a callback the page supplies)
	 * has no way to express that through `navigateTo`, and had to drop row clicks entirely.
	 */
	const handleRowClick = onRowClick
		? onRowClick
		: navigateTo
		? (row: T) => {
				if (!router) {
					// Loud, because the alternative is a dead click. See onRowClick.
					reportAuthoringError(
						`[DataTable] navigateTo="${navigateTo}" needs a RouterContext, and none is mounted: the row click does nothing. Wrap the app in RouterProvider, or pass onRowClick instead.`
					);
					return;
				}
				const { text, missing } = fillTemplate(navigateTo, row);
				if (missing !== undefined) {
					// Loud, because navigating to "/files/" would open another page than the clicked row's.
					warnOnce(`[DataTable] navigateTo="${navigateTo}": the clicked row has no value for {${missing}}, so the row click does nothing (row keys: ${Object.keys(row).sort().join(', ') || 'none'}).`);
					return;
				}
				router.navigate(text);
		  }
		: undefined;

	// Independent controlled/uncontrolled pairs (replacing the old single all-or-nothing
	// DataTableState) - each falls back to its own local useState when the matching
	// on*Change prop is absent, matching the mechanical urlBackedPair codegen's own per-pair
	// controlled/uncontrolled convention.
	const [internalSortCol, setInternalSortCol] = useState('');
	const activeSortCol = sortCol ?? internalSortCol;
	function handleSortColChange(next: string) {
		if (onSortColChange) {
			onSortColChange(next);
		} else {
			setInternalSortCol(next);
		}
	}

	const [internalSortDir, setInternalSortDir] = useState<SortDir>('desc');
	const activeSortDir: SortDir = sortDir ?? internalSortDir;
	function handleSortDirChange(next: SortDir) {
		if (onSortDirChange) {
			onSortDirChange(next);
		} else {
			setInternalSortDir(next);
		}
	}

	const [filterState, setFilterState] = useState<Record<string, unknown>>(defaultFilters ?? {});

	const setFilter = useCallback((key: string, value: unknown) => {
		setFilterState(prev => ({ ...prev, [key]: value }));
	}, []);

	// Custom filter predicates registered by filter components with row-shape-specific
	// knowledge DataTable itself must not have (see the header comment's OUT OF SCOPE list,
	// and HideMetaToggle's own registerFilterPredicate call).
	const predicatesRef = useRef<Record<string, DataTableFilterPredicate>>({});
	const registerFilterPredicate = useCallback((key: string, predicate: DataTableFilterPredicate) => {
		predicatesRef.current[key] = predicate;
	}, []);

	const filteredRows = useMemo(() => {
		if (Object.keys(filterState).length === 0) {
			return rows;
		}
		return rows.filter(row => applyFilters(row, filterState, predicatesRef.current));
	}, [rows, filterState]);

	// Initialise from the controlled sortCol/sortDir so sort persists across page reloads
	const [sort, setSort] = useState<{ key: string; dir: SortDir } | null>(
		activeSortCol ? { key: activeSortCol, dir: activeSortDir } : null
	);

	const sortedRows = useMemo(() => {
		if (!sort) {
			return filteredRows;
		}
		const { key, dir } = sort;
		return [...filteredRows].sort((a, b) => {
			const av = a[key];
			const bv = b[key];
			if (typeof av === 'number' && typeof bv === 'number') {
				return dir === 'asc' ? av - bv : bv - av;
			}
			const cmp = String(av ?? '').localeCompare(String(bv ?? ''));
			return dir === 'asc' ? cmp : -cmp;
		});
	}, [filteredRows, sort]);

	// Track expanded row by stable identity (id > key > fallback index)
	const [expandedRows, setExpandedRows] = useState<ReadonlySet<unknown>>(() => new Set());

	// --- Selection state ----------------------------------------------------------
	const [selectedIds, setSelectedIds] = useState<string[]>([]);

	// A row's selection identity: its `rowKey` value, else its position in `rows` (stable while `rows` is the same array,
	// across sorting and filtering). Rows used to be keyed by `row.id ?? ''`, so every row without an id shared one
	// key and toggled together.
	const rowIds = useMemo(() => {
		const ids = new Map<T, string>();
		const seen = new Map<string, number>();
		let missing = 0;
		rows.forEach((row, index) => {
			const raw = row[rowKey];
			let rowId: string;
			if (raw === undefined || raw === null || raw === '') {
				missing += 1;
				rowId = `#${index}`;
			} else {
				rowId = String(raw);
			}
			seen.set(rowId, (seen.get(rowId) ?? 0) + 1);
			ids.set(row, rowId);
		});
		if (selectable || expansion !== undefined) {
			if (missing > 0) {
				warnOnce(
					`[DataTable] ${missing} row(s) have no "${rowKey}" value: their ${selectable ? 'selection' : 'expansion'} falls back to their position in the rows, ` +
						`which changes when the rows are reloaded in another order. Give the rows a "${rowKey}" or set rowKey to a unique column.`
				);
			}
		}
		if (selectable) {
			const duplicated = [...seen.entries()].filter(([, count]) => count > 1).map(([value]) => value);
			if (duplicated.length > 0) {
				warnOnce(
					`[DataTable] rows share the same "${rowKey}" (${duplicated.slice(0, 5).join(', ')}): selecting one row selects all rows ` +
						`with the same value. Use a unique column (rowKey).`
				);
			}
		}
		return ids;
	}, [rows, rowKey, selectable, expansion]);
	const idOf = (row: T): string => rowIds.get(row) ?? String(row[rowKey] ?? '');

	// The tooltip of a row that cannot be selected: its own reason when the row field holds a text, else the table's one.
	const reasonOf = (row: T): string | undefined => {
		const own = notSelectableReasonField === undefined || notSelectableReasonField === '' ? undefined : row[notSelectableReasonField];
		return typeof own === 'string' && own.trim() !== '' ? own : notSelectableReason;
	};
	// The row where the last plain / ctrl-click landed: a shift-click selects the rows between it and the clicked one.
	const anchorId = useRef<string | null>(null);
	const isSelectable = useCallback((row: T): boolean => selectableCondition === undefined || selectableCondition === '' || rowFieldHolds(selectableCondition, row), [selectableCondition]);

	const toggleRow = useCallback((id: string) => {
		anchorId.current = id;
		setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
	}, []);

	// Shift-click: every selectable row between the anchor and the clicked one (in the visible order) takes the state the clicked checkbox
	// takes. Without an anchor still on screen (first click, or the anchor was filtered out) it is a plain click.
	const selectRange = useCallback((visibleIds: string[], id: string, checked: boolean) => {
		const from = anchorId.current === null ? -1 : visibleIds.indexOf(anchorId.current);
		const to = visibleIds.indexOf(id);
		if (from === -1 || to === -1) {
			toggleRow(id);
			return;
		}
		const range = new Set(visibleIds.slice(Math.min(from, to), Math.max(from, to) + 1));
		anchorId.current = id;
		setSelectedIds(prev => (checked ? [...prev, ...[...range].filter(x => !prev.includes(x))] : prev.filter(x => !range.has(x))));
	}, [toggleRow]);

	const toggleAll = useCallback((allIds: string[]) => {
		setSelectedIds(prev => (allIds.length > 0 && allIds.every(id => prev.includes(id)) ? [] : allIds));
	}, []);

	const clearSelection = useCallback(() => setSelectedIds([]), []);

	// A row that left the table (deleted, filtered out by the source, reloaded elsewhere) cannot stay selected: the toolbar would
	// count rows nobody can see and a batch action would not reach them. Pruned by id, so a reload with new objects keeps the selection.
	useEffect(() => {
		const present = new Set<string>();
		rows.forEach(row => {
			if (isSelectable(row)) {
				present.add(rowIds.get(row) ?? '');
			}
		});
		setSelectedIds(prev => {
			const kept = prev.filter(id => present.has(id));
			return kept.length === prev.length ? prev : kept;
		});
	}, [rowIds, rows, isSelectable]);

	// The React key of each row: its `rowKey` value, so a row keeps its DOM nodes (a pressed button stays in its row) when a refresh inserts rows above it.
	// Rows that share a value (reported elsewhere when it matters) get the number of the occurrence appended: React must never see two equal keys.
	const reactKeys = useMemo(() => {
		const seen = new Map<string, number>();
		return sortedRows.map((row, index) => {
			const base = String(row[rowKey] ?? row['key'] ?? index);
			const count = seen.get(base) ?? 0;
			seen.set(base, count + 1);
			return count === 0 ? base : `${base}#${count}`;
		});
	}, [sortedRows, rowKey]);
	// Derive current page row IDs for select-all calculation
	const currentPageIds = sortedRows.map(idOf);
	// The header checkbox and a shift range reach the selectable rows only.
	const selectableIds = sortedRows.filter(isSelectable).map(idOf);
	const allSelected = selectableIds.length > 0 && selectableIds.every(id => selectedIds.includes(id));
	const someSelected = selectedIds.length > 0 && !allSelected;

	// Only a non-empty string names the table; anything else is reported and leaves it unnamed.
	let tableName: string | undefined;
	if (ariaLabel !== undefined && ariaLabel !== null) {
		if (typeof ariaLabel === 'string' && ariaLabel.trim() !== '') {
			tableName = ariaLabel;
		} else {
			reportAuthoringMistake(`[DataTable] ariaLabel expects a non-empty string but received ${typeof ariaLabel === 'string' ? 'an empty string' : typeof ariaLabel}: the table stays unnamed.`);
		}
	}
	// `fill`: the rows scroll in their own region. Only the boolean true switches it on (a YAML "yes" must not).
	const fills = fill === true;
	// The region joins the tab order only while it actually scrolls: that is when a keyboard user cannot reach the
	// hidden rows otherwise; a table that fits would only get a useless tab stop.
	const { ref: scrollRef, overflows: scrolls } = useOverflowsY<HTMLDivElement>(fills && !loading, [sortedRows.length, expandedRows, loading]);
	const emptyBody = !loading && sortedRows.length === 0;
	// The box that scrolls sideways is the one around the <table>, filling or not (the filters above it stay in place).
	const edges = useScrollEdges(scrollRef, !loading, [sortedRows.length, expandedRows, normalizedColumns, minWidth]);
	let minWidthRem: number | undefined;
	if (minWidth !== undefined && minWidth !== null) {
		if (typeof minWidth === 'number' && Number.isFinite(minWidth) && minWidth > 0) {
			minWidthRem = minWidth;
		} else {
			reportAuthoringError(`[DataTable] minWidth must be a number of rem above 0 (60 = 60rem), got ${JSON.stringify(minWidth)}; ignored.`);
		}
	}

	// position:fixed for 'floating' escapes layout entirely, so it never shifts the table
	// regardless of where in the DOM it renders - 'bottom' stays in flow, after </table>.
	const selectedRows = rows.filter(r => selectedIds.includes(idOf(r)));
	const batchToolbar = selectable && selectedIds.length > 0 && batchActions.length > 0 && (
		<BatchActionsBar
			actions={batchActions}
			selectedRows={selectedRows}
			count={selectedIds.length}
			onBatchAction={onBatchAction}
			actionPending={actionPending}
			clearSelection={clearSelection}
			className={batchActionsPosition === 'floating' ? BATCH_BAR_FLOATING : fills ? `${BATCH_BAR_INLINE} shrink-0` : BATCH_BAR_INLINE}
		/>
	);

	return (
		<DataTableSelectionCtx.Provider value={{ selectedIds, rows: selectedRows, count: selectedIds.length, total: rows.length, toggleRow, toggleAll, clearSelection }}>
			<DataTableFilterCtx.Provider value={{ filters: filterState, setFilter, registerFilterPredicate, tableId: id }}>
				<div
					className={[
						// A filling table scrolls its rows in the region below, not the whole box.
						fills ? 'flex flex-col overflow-hidden' : 'overflow-x-auto',
						'rounded border border-border bg-surface',
						fontMono ? 'font-mono' : '',
						fillClasses(fill),
					]
						.filter(Boolean)
						.join(' ')}
				>
					{filtersTop && (
						<div className={fills ? `${filtersTopRowClass} shrink-0` : filtersTopRowClass}>
							{filtersTop}
						</div>
					)}
					{filters && (
						<div className={fills ? 'flex shrink-0 flex-wrap gap-2 border-b border-border px-3 py-2' : 'flex flex-wrap gap-2 border-b border-border px-3 py-2'}>
							{filters}
						</div>
					)}
					{/* ONE scroll box for both axes when filling, so the sticky header also follows a horizontal scroll. */}
					<div
						ref={scrollRef}
						className={fills ? (loading ? 'min-h-0 flex-1 overflow-hidden' : 'min-h-0 flex-1 overflow-auto') : 'overflow-x-auto'}
						tabIndex={scrolls ? 0 : undefined}
						role={scrolls ? 'region' : undefined}
						aria-label={scrolls ? 'Table rows' : undefined}
					>
					<table
							className={fills && emptyBody ? 'h-full w-full text-sm' : 'w-full text-sm'}
							style={minWidthRem === undefined ? undefined : { minWidth: `${minWidthRem}rem` }}
							aria-label={tableName}
							aria-busy={loading || refreshing || undefined}>
						<thead>
							<tr className={theadRowClass}>
								{selectable && (
									<th className={headerCellClass('w-8 px-3 py-2', fills)}>
										<div className="flex items-center justify-center">
											<Checkbox
												checked={allSelected}
													indeterminate={someSelected}
												onChange={() => toggleAll(selectableIds)}
												aria-label="Select all rows on this page"
												className="cursor-pointer"
											/>
										</div>
									</th>
								)}
								{expansion && <th className={headerCellClass('w-8', fills)} />}
								{normalizedColumns.map(col => {
									if (col.isLink) {
										// Icon-only column: no visible header, but the name stays available to assistive tech.
										return (
											<th key={col.key} className={headerCellClass('w-8 px-1 py-2', fills)} style={col.width ? { width: `${col.width * 4}px` } : undefined}>
												<span className="sr-only">{col.label}</span>
											</th>
										);
									}
									if (col.sortable) {
										const isActive = sort?.key === col.key;
										const SortIcon = isActive
											? sort!.dir === 'asc'
												? ChevronUp
												: ChevronDown
											: ChevronsUpDown;
										return (
											<th
												key={col.key}
												className={headerCellClass('px-3 py-2 font-normal whitespace-nowrap', fills)}
												style={col.width ? { width: `${col.width * 4}px` } : undefined}
											>
												<span className="inline-flex items-center gap-1 select-none">
													{col.label}
													<IconButton
														icon={<SortIcon className={`h-3 w-3 ${!isActive ? 'opacity-30' : ''}`} aria-hidden="true" />}
														aria-label={`Sort by ${col.label}`}
														size="icon-xs"
														variant="ghost"
														onClick={() => {
															let newSort: { key: string; dir: SortDir } | null;
															if (!isActive) {
																newSort = { key: col.key, dir: 'asc' };
															} else if (sort!.dir === 'asc') {
																newSort = { key: col.key, dir: 'desc' };
															} else {
																newSort = null;
															}
															setSort(newSort);
															handleSortColChange(newSort?.key ?? '');
															handleSortDirChange(newSort?.dir ?? 'asc');
														}}
													/>
												</span>
											</th>
										);
									}
									return (
										<th
											key={col.key}
											className={headerCellClass(`px-3 py-2 font-normal whitespace-nowrap${col.isActions ? ' text-right' : ''}`, fills)}
											style={col.width ? { width: `${col.width * 4}px` } : undefined}
										>
											{col.label}
										</th>
									);
								})}
							</tr>
						</thead>
						<tbody
							className={
								refreshing && !loading
									? 'opacity-60 transition-opacity duration-200 delay-300 motion-reduce:transition-none'
									: 'transition-opacity duration-200'
							}
						>
							{loading ? (
								// Skeleton rows laid out like the real ones (same columns, header stays): nothing jumps when the data arrives.
								// One status for assistive tech; the bars themselves are decorative.
								SKELETON_ROWS.map(ri => (
									<tr key={ri} className="border-b border-border">
										{selectable && <td className="px-3 py-3" />}
										{expansion && <td className="w-8" />}
										{normalizedColumns.map((col, ci) => (
											<td key={col.key} className="px-3 py-3">
												{ri === 0 && ci === 0 && (
													<span role="status" className="sr-only">
														Loading...
													</span>
												)}
												<Skeleton decorative width={SKELETON_WIDTHS[(ri + ci) % SKELETON_WIDTHS.length]} height="0.875rem" />
											</td>
										))}
									</tr>
								))
							) : sortedRows.length === 0 ? (
								<tr className={fills ? 'h-full' : undefined}>
									<td colSpan={normalizedColumns.length + (expansion ? 1 : 0) + (selectable ? 1 : 0)}>
										<div className={fills ? 'flex flex-col items-center justify-center py-6 text-muted' : 'flex flex-col items-center justify-center py-16 text-muted'}>
											{emptyMessage}
										</div>
									</td>
								</tr>
							) : (
								sortedRows.map((row, ri) => {
									const stableKey = row[rowKey] ?? row['key'] ?? ri;
									return (
									<React.Fragment key={reactKeys[ri]}>
										<tr
											// A stable handle for tests and automation: the row's own key, not its position.
											data-row-key={row[rowKey] === undefined || row[rowKey] === null ? undefined : String(row[rowKey])}
											className={[
												'border-b border-border group',
												'hover:bg-bg-secondary',
												handleRowClick ? 'cursor-pointer' : '',
											]
												.filter(Boolean)
												.join(' ')}
											// A link, button or field inside a cell owns its click (same rule as a clickable Card): it does not also open the row.
											onClick={handleRowClick ? e => { if (!isNestedInteractive(e.target, e.currentTarget)) { handleRowClick(row); } } : undefined}
										>
											{selectable && (
												<td className="w-8 px-3 py-1.5">
													<Tooltip content={!isSelectable(row) ? reasonOf(row) : undefined}>
														<div className="flex items-center justify-center">
															<Checkbox
																checked={selectedIds.includes(idOf(row))}
																disabled={!isSelectable(row)}
																onChange={e => {
																	e.stopPropagation();
																	// Shift extends from the anchor to this row; plain and ctrl/cmd toggle this row alone. The keyboard
																	// (shift + space) reaches the same click event.
																	if ((e.nativeEvent as MouseEvent | undefined)?.shiftKey === true) {
																		selectRange(selectableIds, idOf(row), e.target.checked);
																	} else {
																		toggleRow(idOf(row));
																	}
																}}
																onClick={e => e.stopPropagation()}
																aria-label={`Select row ${String(row[rowKey] ?? ri)}`}
																className="cursor-pointer"
															/>
														</div>
													</Tooltip>
												</td>
											)}
											{expansion && (
												<td className="w-8 px-1 py-1.5 text-center">
													{(!expansionCondition || Boolean(row[expansionCondition])) && (
														<Button
															type="button"
															variant="ghost"
															size="icon-xs"
															aria-label={expandedRows.has(stableKey) ? collapseLabel : expandLabel}
															aria-expanded={expandedRows.has(stableKey)}
															aria-controls={expandedRows.has(stableKey) ? `${expansionIdBase}-${ri}` : undefined}
															onClick={e => {
																e.stopPropagation();
																setExpandedRows(prev => {
										const next = new Set(expansionMode === 'single' ? [] : prev);
										if (prev.has(stableKey)) {
											next.delete(stableKey);
										} else {
											next.add(stableKey);
										}
										return next;
									});
															}}
														>
															{expandedRows.has(stableKey) ? (
																<ChevronDown className="h-3 w-3" aria-hidden="true" />
															) : (
																<ChevronRight className="h-3 w-3" aria-hidden="true" />
															)}
														</Button>
													)}
												</td>
											)}
											{normalizedColumns.map(col => {
												if (col.isLink) {
													return (
														<td
															key={col.key}
															className="w-8 px-1 py-1.5 text-center"
															style={col.width ? { width: `${col.width * 4}px` } : undefined}
														>
															{col.render(row, renderContext)}
														</td>
													);
												}
												if (col.isActions && col.actions) {
													return (
														<td
															key={col.key}
															// The actions sit at the end of the row, in a column only as wide as its icons unless a width is given.
															className={col.width ? 'px-3 py-1.5' : 'w-px whitespace-nowrap px-3 py-1.5'}
															style={col.width ? { width: `${col.width * 4}px` } : undefined}
															// A click on a row action belongs to the action: without this, Delete also opened the row (navigateTo / onRowClick).
															onClick={e => e.stopPropagation()}
														>
															<div className="flex items-center justify-end gap-1">
																{col.actions.map((item, ii) => {
																	if (item.condition && !rowFieldHolds(item.condition, row)) {
																		return null;
																	}
																	// Shown but off for this row: the reason is its tooltip.
																	const unavailable = Boolean(item.enabledWhen) && !rowFieldHolds(item.enabledWhen!, row);
																	const unavailableReason = unavailable ? (item.disabledReason ?? 'Not available for this row') : undefined;
																	if (!item.icon) {
																		// Loud, because the alternative is an invisible icon-only
																		// button - see IconButton's required `icon` prop below.
																		reportAuthoringMistake(
																			`[DataTable] action "${item.action}" has no icon: falling back to a text button. Row actions render icon-only; pass an \`icon\` to use that.`
																		);
																		return (
																			<Button
																				key={ii}
																				type="button"
																				variant={item.variant ?? 'ghost'}
																				size="sm"
																				disabled={unavailable}
																				disabledReason={unavailableReason}
																				loading={isRowActionPending(item.action, row, actionPending, actionPendingRows)}
																				aria-busy={isRowActionPending(item.action, row, actionPending, actionPendingRows) || undefined}
																				onClick={() => onAction?.(item.action, row)}
																				aria-label={item.label}
																			>
																				{item.label}
																			</Button>
																		);
																	}
																	return (
																		<IconButton
																			key={ii}
																			icon={isRowActionPending(item.action, row, actionPending, actionPendingRows) ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" /> : item.icon}
																			aria-label={item.label}
																			variant={item.variant ?? 'ghost'}
																			size="icon-xs"
																			disabled={unavailable || isRowActionPending(item.action, row, actionPending, actionPendingRows)}
																			tooltip={unavailableReason}
																			aria-busy={isRowActionPending(item.action, row, actionPending, actionPendingRows) || undefined}
																			onClick={() => onAction?.(item.action, row)}
																		/>
																	);
																})}
															</div>
														</td>
													);
												}
												const rendered = col.render(row, renderContext);
												// Muted for metadata formats or explicit muted:true columns
												const isMuted =
													col.muted === true ||
													col.format === 'time' ||
													col.format === 'ms' ||
													col.format === 'datetime' ||
													col.format === 'date';
												// Content columns (no fixed width, not metadata) allow wrapping; others are nowrap
												const isFlexContent = !isMuted && !col.width && !col.truncate && !col.nowrap;
												// The explicit tooltip of the column, else (truncate) the full text of the cell.
												const cellTooltip = col.cellTitle?.(row, renderContext) ?? (col.truncate && typeof rendered === 'string' ? rendered : undefined);
												return (
													<td
														key={col.key}
														className={[
															'px-3 py-1.5',
															isMuted
																? 'text-muted whitespace-nowrap'
																: 'text-content',
															col.mono ? 'font-mono text-sm' : '',
															isFlexContent ? (col.wrap === 'words' ? 'break-words' : 'break-all') : 'whitespace-nowrap',
															col.truncate ? 'max-w-xs truncate' : '',
														]
															.filter(Boolean)
															.join(' ')}
														style={col.width ? { width: `${col.width * 4}px` } : undefined}
													>
														{cellTooltip === undefined ? (
															rendered
														) : (
															// Only a cell with a tooltip text gets the wrapper. A truncated cell keeps its ellipsis: the wrapper is
															// capped at the cell width and the inner span (min-w-0) is the one that truncates.
															// A tooltip that repeats the cell text is not read a second time as a description.
															<Tooltip content={cellTooltip} describe={cellTooltip !== rendered} className={col.truncate ? 'min-w-0 max-w-full' : undefined}>
																<span className={col.truncate ? 'min-w-0 truncate' : undefined}>{rendered}</span>
															</Tooltip>
														)}
													</td>
												);
											})}
										</tr>
										{expansion && expandedRows.has(stableKey) && renderNode && (!expansionCondition || Boolean(row[expansionCondition])) && (
											<tr className="bg-bg-secondary">
												{/* Spans the expansion toggle column (always present here) and the selection column when shown. */}
												<td id={`${expansionIdBase}-${ri}`} colSpan={normalizedColumns.length + 1 + (selectable ? 1 : 0)} className="px-3 py-2">
													{/* Pinned to the start edge of the visible box and as wide as it (only while the table scrolls sideways), so the details never scroll away. 1.5rem is the cell's px-3. */}
													<div className="sticky start-3" style={edges.width > 0 ? { width: `calc(${edges.width}px - 1.5rem)` } : undefined}>
														{renderNode(expansion, { row })}
													</div>
												</td>
											</tr>
										)}
									</React.Fragment>
									);
								})
							)}
						</tbody>
					</table>
					</div>
					{/* Zero-height anchor right under the scroll box: the cues hang from it over the box, so they do not scroll with the content. */}
					{(edges.left || edges.right) && (
						<div className="pointer-events-none relative h-0 shrink-0">
							{edges.left && <span {...SCROLL_CUE_PROPS('left')} className={SCROLL_CUE_CLASSES.left} style={cueStyle(edges, 'left')} />}
							{edges.right && <span {...SCROLL_CUE_PROPS('right')} className={SCROLL_CUE_CLASSES.right} style={cueStyle(edges, 'right')} />}
						</div>
					)}
					{/* In flow but after the rows: selecting a row must never push the rows down under the pointer. */}
					{batchActionsPosition === 'bottom' && batchToolbar}
				</div>
				{batchActionsPosition === 'floating' && batchToolbar}
			</DataTableFilterCtx.Provider>
		</DataTableSelectionCtx.Provider>
	);
}

/** A row field read as a condition: "field" holds when truthy, "!field" when falsy. */
function rowFieldHolds(spec: string, row: Record<string, unknown>): boolean {
	const negate = spec.startsWith('!');
	return Boolean(row[negate ? spec.slice(1) : spec]) !== negate;
}
