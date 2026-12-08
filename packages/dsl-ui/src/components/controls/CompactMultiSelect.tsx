import React from 'react';
import { ChevronDown } from 'lucide-react';
import * as Popover from '@radix-ui/react-popover';

import { useOptionalUrlParam } from '@dsl-ui/context/UrlParamContext.js';
import { reportAuthoringMistake } from '@dsl-ui/utils/devDiagnostics.js';
import { warnUnknownChoice } from '@dsl-ui/utils/warnUnknownChoice.js';
import { portalHost } from '../display/_tooltipCard.js';
import type { FieldSelectOption } from '../form/FieldSelect.js';
import { COMPACT_CHEVRON_BASE, COMPACT_CONTROL_BASE, COMPACT_CONTROL_SIZES } from './_compactControl.js';
import { Button } from './_Button.js';
import { Checkbox } from './Checkbox.js';

// The popover card: the look of the other floating lists (border, surface, shadow), as wide as the trigger at least, scrolling past 15rem.
const LIST_CLASS = 'z-50 flex max-h-60 min-w-[var(--radix-popover-trigger-width)] flex-col gap-1 overflow-y-auto rounded border border-border bg-surface p-2 text-sm text-content shadow-md';

// The values travel in one URL parameter, comma-separated, so a value can never contain a comma.
const SEPARATOR = ',';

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
	options: FieldSelectOption[];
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
export function CompactMultiSelect({ urlParam, resetUrlParams, value: valueProp, options, onChange: onChangeProp, ariaLabel, placeholder, disabled, size = 'md' }: CompactMultiSelectProps) {
	warnUnknownChoice('CompactMultiSelect', 'size', size, COMPACT_CONTROL_SIZES);
	const sizeClasses = COMPACT_CONTROL_SIZES[size] ?? COMPACT_CONTROL_SIZES.md;
	const [rawUrlValue, setUrlValue] = useOptionalUrlParam(urlParam, { resetUrlParams });
	const triggerRef = React.useRef<HTMLButtonElement>(null);
	const [open, setOpen] = React.useState(false);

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
			setUrlValue(values.join(SEPARATOR));
		} else {
			onChangeProp(values);
		}
	};
	const toggle = (value: string): void => {
		const next = new Set(chosen);
		if (next.has(value)) {
			next.delete(value);
		} else {
			next.add(value);
		}
		// The order of the options, then the unknown ones: the same choice always gives the same text (and the same URL).
		write([...options.map(opt => opt.value), ...unknown].filter(candidate => next.has(candidate)));
	};

	return (
		<Popover.Root open={open} onOpenChange={setOpen}>
			<Popover.Trigger asChild>
				{/* violations-suppress: react/no-raw-button CompactMultiSelect IS the atomic wrapper of this select-shaped trigger, as CompactSelect is for its native select */}
				<button
					ref={triggerRef}
					type="button"
					disabled={disabled}
					aria-label={ariaLabel}
					className={`${COMPACT_CONTROL_BASE} ${sizeClasses.select} relative inline-flex items-center whitespace-nowrap text-left`}
				>
					{summary(chosen, options, placeholder ?? ariaLabel)}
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
					{options.map(opt => (
						<Checkbox key={opt.value} label={opt.label} checked={chosen.includes(opt.value)} onChange={() => toggle(opt.value)} />
					))}
					{unknown.map(value => (
						<Checkbox key={value} label={`Unknown: ${value}`} checked onChange={() => toggle(value)} />
					))}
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
