import React from 'react';
import { ChevronDown } from 'lucide-react';
import * as Popover from '@radix-ui/react-popover';

import { useOptionalUrlParam } from '@dsl-ui/context/UrlParamContext.js';
import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { warnUnknownChoice } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';
import { Badge } from '@dsl-ui/components/display/labels/Badge.js';
import { portalHost } from '@dsl-ui/components/display/feedback/_tooltipCard.js';
import type { FieldSelectOption } from '@dsl-ui/components/form/fields/FieldSelect.js';
import { SearchBar } from '@dsl-ui/components/table/SearchBar.js';
import { COMPACT_CHEVRON_BASE, COMPACT_CONTROL_BASE, COMPACT_CONTROL_SIZES } from './_compactControl.js';
import { Button } from '../buttons/_Button.js';
import { Checkbox } from '../toggles/Checkbox.js';

// The popover card: the look of the other floating lists (border, surface, shadow), as wide as the trigger at least, scrolling past 15rem.
const LIST_CLASS = 'z-50 flex max-h-60 min-w-[var(--radix-popover-trigger-width)] flex-col gap-1 overflow-y-auto rounded border border-border bg-surface p-2 text-sm text-content shadow-md';

// The values travel in one URL parameter, comma-separated, so a value can never contain a comma.
const SEPARATOR = ',';

const DEFAULT_SEARCH_LABEL = 'Search';
const DEFAULT_SELECT_ALL_LABEL = 'Select all';

/** A select option, with an optional `count` shown muted at the end of its row (how many items it would match). */
export interface CompactMultiSelectOption {
	/** The value written when the option is chosen. Without a comma when `urlParam` is used. */
	value: string;
	/** The text of the row. */
	label: string;
	/** A finite number of 0 or more, drawn muted at the end of the row and read after the label ("Machine 1, 12"). Anything else is reported and not drawn. */
	count?: number;
}

export interface CompactMultiSelectProps {
	/**
	 * URL search param name backing the chosen values, comma-separated (`machine=m1,m3`; absent or empty means nothing chosen). When set, `value`/`onChange` are
	 * ignored and a page can filter a $sources entry with `$urlParam.machine`. Requires RouterProvider. An option value must not contain a comma.
	 */
	urlParam?: string;
	/** Other URL search params deleted in the same URL update when the choice changes, typically ["page"]. Requires `urlParam`. */
	resetUrlParams?: string[];
	/** The chosen option values. Ignored when `urlParam` is set. */
	value: string[];
	options: CompactMultiSelectOption[];
	/** Ignored when `urlParam` is set. Receives the chosen values in the order of `options`. */
	onChange: (values: string[]) => void;
	/**
	 * The control's accessible name. Required, as for CompactSelect: there is no visible label, so this is the only name the control has.
	 * Named `ariaLabel` because the entries generator skips `aria-*` props.
	 */
	ariaLabel: string;
	/** The text shown while nothing is chosen, e.g. "All machines". Without it the trigger shows the `ariaLabel`. */
	placeholder?: string;
	disabled?: boolean;
	/** `md` (default) is the standalone control. `sm` is the toolbar height shared with CompactSelect `sm`, `SearchBar size="sm"`, `ChipButton` and `RefreshButton`. */
	size?: 'md' | 'sm';
	/** A search field at the top of the list: the rows narrow to the labels that contain the text (case-insensitive). The chosen values stay chosen; the text is forgotten when the list closes. */
	searchable?: boolean;
	/** The accessible name of the search field. Default "Search". */
	searchLabel?: string;
	/** A "Select all" row that checks every visible (searched) option, or unchecks them when they are all checked. Clear stays. */
	selectAll?: boolean;
	/** The text of the "Select all" row. Default "Select all". */
	selectAllLabel?: string;
	/** Controls the open state from the page (with `onOpenChange`). Without it the list keeps its own state. */
	open?: boolean;
	/** Called on every request to open or close the list, controlled or not. */
	onOpenChange?: (open: boolean) => void;
	/** The text of the trigger instead of the summary of the choice. The `ariaLabel` remains the accessible name. */
	label?: string;
	/** A small badge with the number chosen on the trigger, and the name "<ariaLabel>, <n> selected" while something is chosen. */
	showSelectedCount?: boolean;
}

function splitParam(raw: string | null): string[] {
	return raw === null || raw === '' ? [] : raw.split(SEPARATOR);
}

/** One short text for the trigger: the placeholder, the label of the only choice, or the first label and how many more. */
function summary(chosen: string[], options: FieldSelectOption[], placeholder: string): string {
	if (chosen.length === 0) {
		return placeholder;
	}
	const labelOf = (value: string): string => options.find(opt => opt.value === value)?.label ?? `Unknown: ${value}`;
	return chosen.length === 1 ? labelOf(chosen[0]!) : `${labelOf(chosen[0]!)} +${chosen.length - 1}`;
}

/**
 * A multi-value filter for a toolbar: compact, no visible label, a popover of checkboxes. FieldMultiSelect is a labelled form field and CompactSelect takes one
 * value, so neither fits a `filtersTop` row. Empty means "no filter". A chosen value that no option carries (an edited link, changed options) stays in the list
 * as an "Unknown" row, so it can be removed.
 *
 * @registryCategory atomic
 * @registryTags select multi-select compact toolbar filter
 * @registryBind formData onChange
 */
export function CompactMultiSelect({ urlParam, resetUrlParams, value: valueProp, options, onChange: onChangeProp, ariaLabel, placeholder, disabled, size = 'md', searchable, searchLabel, selectAll, selectAllLabel, open: openProp, onOpenChange, label, showSelectedCount }: CompactMultiSelectProps) {
	warnUnknownChoice('CompactMultiSelect', 'size', size, COMPACT_CONTROL_SIZES);
	const sizeClasses = COMPACT_CONTROL_SIZES[size] ?? COMPACT_CONTROL_SIZES.md;
	const [rawUrlValue, setUrlValue] = useOptionalUrlParam(urlParam, { resetUrlParams });
	const triggerRef = React.useRef<HTMLButtonElement>(null);
	const countId = React.useId();
	const [ownOpen, setOwnOpen] = React.useState(false);
	const [search, setSearch] = React.useState('');

	// null is "no value" (an absent YAML key); any other non-boolean is a mistake and leaves the list uncontrolled.
	if (openProp != null && typeof openProp !== 'boolean') {
		reportAuthoringMistake(`[CompactMultiSelect] "${ariaLabel}": open must be true or false, got ${typeof openProp}; the list keeps its own state.`);
	}
	const controlled = typeof openProp === 'boolean';
	const open = controlled ? openProp : ownOpen;
	const setOpen = (next: boolean): void => {
		if (!controlled) {
			setOwnOpen(next);
		}
		if (typeof onOpenChange === 'function') {
			onOpenChange(next);
		}
	};
	// The search text lives as long as the list is open, whoever closes it (the user or the page).
	React.useEffect(() => {
		if (!open) {
			setSearch('');
		}
	}, [open]);

	const textProp = (prop: string, raw: unknown): string | undefined => {
		if (raw == null || raw === '') {
			return undefined;
		}
		if (typeof raw !== 'string') {
			reportAuthoringMistake(`[CompactMultiSelect] "${ariaLabel}": ${prop} must be text, got ${typeof raw}; it is ignored.`);
			return undefined;
		}
		return raw;
	};
	const searchName = textProp('searchLabel', searchLabel) ?? DEFAULT_SEARCH_LABEL;
	const selectAllName = textProp('selectAllLabel', selectAllLabel) ?? DEFAULT_SELECT_ALL_LABEL;
	const triggerText = textProp('label', label);

	const commaOption = urlParam != null ? options.find(opt => opt.value.includes(SEPARATOR)) : undefined;
	if (commaOption !== undefined) {
		reportAuthoringMistake(`[CompactMultiSelect] "${ariaLabel}": option value "${commaOption.value}" contains a comma, which separates the values in the URL parameter "${urlParam}"; it cannot be told apart. Use a value without a comma.`);
	}

	const chosen = urlParam != null ? splitParam(rawUrlValue) : valueProp;
	const known = new Set(options.map(opt => opt.value));
	// The unknown choices come after the options and are always checked.
	const unknown = chosen.filter(value => !known.has(value));
	const write = (values: string[]): void => {
		if (urlParam != null) {
			// An empty selection removes the param (no dangling `?machine=`), same as an emptied SearchBar.
			setUrlValue(values.length === 0 ? null : values.join(SEPARATOR));
		} else {
			onChangeProp(values);
		}
	};
	// The order of the options, then the unknown ones: the same choice always gives the same text (and the same URL).
	const writeSet = (next: Set<string>): void => write([...options.map(opt => opt.value), ...unknown].filter(candidate => next.has(candidate)));
	const toggle = (value: string): void => {
		const next = new Set(chosen);
		if (next.has(value)) {
			next.delete(value);
		} else {
			next.add(value);
		}
		writeSet(next);
	};

	// A plain substring, no fuzzy matching. Only the rows are narrowed: a hidden chosen value stays chosen.
	const query = searchable === true ? search.toLowerCase() : '';
	const matches = (rowLabel: string): boolean => query === '' || rowLabel.toLowerCase().includes(query);
	const visibleOptions = options.filter(opt => matches(String(opt.label)));
	const visibleUnknown = unknown.filter(value => matches(`Unknown: ${value}`));
	const visibleValues = [...visibleOptions.map(opt => opt.value), ...visibleUnknown];
	const visibleChosen = visibleValues.filter(value => chosen.includes(value)).length;
	const toggleAllVisible = (): void => {
		const next = new Set(chosen);
		const everyChosen = visibleChosen === visibleValues.length;
		for (const value of visibleValues) {
			if (everyChosen) {
				next.delete(value);
			} else {
				next.add(value);
			}
		}
		writeSet(next);
	};

	// A count is a finite number of 0 or more; null is "no count".
	const countOf = (opt: CompactMultiSelectOption): number | undefined => {
		if (opt.count == null) {
			return undefined;
		}
		if (typeof opt.count !== 'number' || !Number.isFinite(opt.count) || opt.count < 0) {
			reportAuthoringMistake(`[CompactMultiSelect] "${ariaLabel}": the count of option "${opt.value}" must be a number of 0 or more, got ${JSON.stringify(opt.count) ?? typeof opt.count}; it is not drawn.`);
			return undefined;
		}
		return opt.count;
	};
	const withCount = showSelectedCount === true && chosen.length > 0;

	return (
		<Popover.Root open={open} onOpenChange={setOpen}>
			<Popover.Trigger asChild>
				{/* violations-suppress: react/no-raw-button CompactMultiSelect IS the atomic wrapper of this select-shaped trigger, as CompactSelect is for its native select */}
				<button
					ref={triggerRef}
					type="button"
					disabled={disabled}
					aria-label={withCount ? `${ariaLabel}, ${chosen.length} selected` : ariaLabel}
					className={`${COMPACT_CONTROL_BASE} ${sizeClasses.select} relative inline-flex items-center whitespace-nowrap text-left`}
				>
					{triggerText ?? summary(chosen, options, placeholder ?? ariaLabel)}
					{withCount && (
						// The count is in the accessible name already.
						<span aria-hidden="true" className="ml-1.5 inline-flex">
							<Badge label={chosen.length} size="xs" variant="primary" tone="subtle" />
						</span>
					)}
					<ChevronDown className={`${COMPACT_CHEVRON_BASE} ${sizeClasses.chevron}`} aria-hidden="true" />
				</button>
			</Popover.Trigger>
			<Popover.Portal container={portalHost(triggerRef.current) as HTMLElement}>
				<Popover.Content
					align="start"
					sideOffset={4}
					aria-label={ariaLabel}
					className={LIST_CLASS}
				>
					{searchable === true && <SearchBar size="sm" width="full" debounceMs={0} value={search} onChange={setSearch} ariaLabel={searchName} placeholder={searchName} />}
					{selectAll === true && visibleValues.length > 0 && (
						<Checkbox
							label={selectAllName}
							checked={visibleChosen === visibleValues.length}
							indeterminate={visibleChosen > 0 && visibleChosen < visibleValues.length}
							onChange={toggleAllVisible}
						/>
					)}
					{visibleOptions.map(opt => {
						const count = countOf(opt);
						const countDomId = `${countId}-${opt.value}`;
						const checkbox = (
							<Checkbox label={opt.label} checked={chosen.includes(opt.value)} onChange={() => toggle(opt.value)} aria-describedby={count === undefined ? undefined : countDomId} />
						);
						return count === undefined ? (
							<React.Fragment key={opt.value}>{checkbox}</React.Fragment>
						) : (
							<div key={opt.value} className="flex items-center justify-between gap-3">
								{checkbox}
								<span id={countDomId} className="text-xs text-muted tabular-nums">{count}</span>
							</div>
						);
					})}
					{visibleUnknown.map(value => (
						<Checkbox key={value} label={`Unknown: ${value}`} checked onChange={() => toggle(value)} />
					))}
					{query !== '' && visibleValues.length === 0 && <span className="px-1 text-xs text-muted">No match</span>}
					{chosen.length > 0 && (
						<Button variant="link" size="xs" className="mt-1 self-start" onClick={() => write([])}>
							Clear
						</Button>
					)}
				</Popover.Content>
			</Popover.Portal>
		</Popover.Root>
	);
}
