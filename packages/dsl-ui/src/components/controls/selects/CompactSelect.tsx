import React from 'react';

import { useOptionalUrlParam } from '@dsl-ui/context/UrlParamContext.js';
import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import type { FieldSelectOption } from '@dsl-ui/components/form/fields/FieldSelect.js';
import { warnUnknownChoice } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';
import { Tooltip } from '@dsl-ui/components/overlay/Tooltip.js';
import { COMPACT_CHEVRON_BASE, COMPACT_CONTROL_BASE, COMPACT_CONTROL_SIZES } from './_compactControl.js';
import { useStoredUrlChoice } from './useStoredUrlChoice.js';
import { booleanOf } from '@dsl-ui/utils/stack/stackSemantics.js';
import { SelectTrailingIcon } from './_SelectTrailingIcon.js';

export interface CompactSelectProps {
	/**
	 * URL search param name backing the selected value, e.g. "status". When set, CompactSelect
	 * reads/writes it via UrlParamContext (see useOptionalUrlParam) and `value`/`onChange` are
	 * ignored, so a page can filter a $sources entry with `$urlParam.status`. Requires RouterProvider.
	 */
	urlParam?: string;
	/**
	 * Other URL search params deleted in the same URL update when the choice changes, typically
	 * ["page"] so changing a filter does not leave a stale page number behind. Requires `urlParam`.
	 */
	resetUrlParams?: string[];
	/** Ignored when `urlParam` is set. */
	value: string;
	options: FieldSelectOption[];
	/** Ignored when `urlParam` is set. */
	onChange: (value: string) => void;
	/**
	 * The control's accessible name. Required, not optional.
	 *
	 * There is no visible label by design, so this is the only name the control has -- and an unnamed
	 * control is the exact defect that left three shipped date fields announcing nothing. The type is
	 * what enforces it; a caller cannot forget.
	 *
	 * Named `ariaLabel` rather than `aria-label` because the entries generator skips `aria-*` props, so
	 * the DOM-attribute spelling would be unreachable from a DSL page.
	 */
	ariaLabel: string;
	/** The empty choice. Omitted, there is no empty option to pick by accident. */
	placeholder?: string;
	disabled?: boolean;
	/** A wait is in progress on this select (a save started by its change): a loader takes the place of the chevron and the select writes `aria-busy`. The value stays shown, the select is not greyed, and a change made meanwhile is ignored. Typically `busy: $ctx.$actionPending.<action>`. @default false */
	busy?: boolean;
	/**
	 * `md` (default) is the standalone select. `sm` is the toolbar height shared with `SearchBar size="sm"`, `ChipButton` and
	 * `RefreshButton`, and the one to use inline inside a chip.
	 */
	size?: 'md' | 'sm';
	/** A hint shown through the Tooltip on hover and keyboard focus, and used as the select's description (not a native title). */
	tooltip?: string;
	/**
	 * Value shown while the `urlParam` is absent from the URL, e.g. the choice a page's sources assume when they
	 * receive no parameter. It is only displayed: the URL is not written until the user picks something. Ignored
	 * without `urlParam`. Should be one of the option values; a text that is not is still shown (as `Unknown: <value>`)
	 * and reported once in development, any other type is ignored and reported. A present but empty parameter
	 * (`?name=`) depends on the placeholder: with one it is a choice (the placeholder) and does not fall back to the
	 * default; without one no option can represent it, so it is treated like an absent param and the default is shown.
	 */
	defaultValue?: string;
	/**
	 * localStorage key remembering the choice, so a user who comes back finds the select where they left it. Only
	 * meaningful with `urlParam`; without it the prop is ignored and reported once in development. Precedence: URL
	 * param, then the stored value, then `defaultValue`.
	 *
	 * - On load, with the param absent and a stored value that is one of the options and differs from `defaultValue`, the
	 *   stored value is written to the URL (history replace, other params kept). Sources reading `$urlParam.<name>`
	 *   therefore load once without it and refetch once with it. A stored value equal to `defaultValue` writes nothing.
	 * - A param in the URL wins for that load and becomes the stored choice. The storage mirrors the URL value: an option
	 *   is stored; the empty text (`?name=`) with a placeholder is a choice: it removes the entry and is never stored or
	 *   restored; without a placeholder it is not a choice and is treated like an absent param (the stored option is
	 *   restored to the URL and the entry is kept); any other text (a hand-edited link) is shown as `Unknown: <value>` and leaves the entry alone.
	 * - Every user change writes the URL and the storage. Another tab storing an option updates the select and the URL.
	 * - Removing the param from the URL later restores the stored choice again; picking an option replaces it.
	 * - Format: the raw option value under exactly this key, no prefix, so a host can read or clear it. Use a key
	 *   distinct per select and unlikely to collide with the host's own (e.g. "orders.period").
	 * - A stored text that is not an option is ignored, reported once in development naming the key, and left in place.
	 *   A localStorage that throws (private mode, quota, disabled) is reported once in development; the select keeps
	 *   working from the URL alone. No `window` or `localStorage`: nothing is read or written.
	 * - Must be a non-empty text; any other type is ignored and reported once (`null` means no value).
	 */
	storageKey?: string;
}

/**
 * A select for a toolbar: compact, no visible label, generic options.
 *
 * Neither existing select fits that shape. PageSizeSelect is compact and label-less but renders its
 * options as "N / page" from a number[], locked to pagination. FieldSelect takes generic options but
 * goes through FieldWrapper, so it comes with a visible label and a full-width control. Consumers
 * needing a labelled-by-context dropdown in a row of controls therefore fell back to a raw `<select>`,
 * which is how the orchestrator's log run selector ended up unstyled and unnamed.
 *
 * @registryCategory atomic
 * @registryTags select compact toolbar filter
 * @registryBind formData onChange
 */
export function CompactSelect({ urlParam, resetUrlParams, value: valueProp, options, onChange: onChangeProp, ariaLabel, placeholder, disabled, busy, defaultValue: defaultProp, storageKey: storageKeyProp, size = 'md', tooltip }: CompactSelectProps) {
	warnUnknownChoice('CompactSelect', 'size', size, COMPACT_CONTROL_SIZES);
	const sizeClasses = COMPACT_CONTROL_SIZES[size] ?? COMPACT_CONTROL_SIZES.md;
	const isBusy = booleanOf('CompactSelect', 'busy', busy, 'it is ignored.') === true;
	const hintId = React.useId();
	const [rawUrlValue, setUrlValue] = useOptionalUrlParam(urlParam, { resetUrlParams });
	// Without a placeholder no option can represent the empty text, so `?name=` is not a choice: it counts as absent for
	// the display, the default and the stored value alike. With a placeholder the empty text stays a choice.
	const urlValue = rawUrlValue === '' && placeholder === undefined ? null : rawUrlValue;
	// `null` is "no value" for every prop (a YAML `key:` with nothing); only a text can be shown as a choice.
	const defaultValue = typeof defaultProp === 'string' ? defaultProp : undefined;
	// The empty text is a valid default only when a placeholder gives it an option.
	const defaultListed = defaultValue !== undefined && (options.some(opt => opt.value === defaultValue) || (defaultValue === '' && placeholder !== undefined));
	if (defaultProp != null && !defaultListed) {
		reportAuthoringMistake(`[CompactSelect] defaultValue ${typeof defaultProp === 'string' ? `"${defaultProp}"` : String(defaultProp)} is not one of the option values (${options.map(opt => opt.value).join(', ')})${defaultValue === undefined ? ' and is ignored: it must be a text' : ''}.`);
	}
	const storageKeyUsable = typeof storageKeyProp === 'string' && storageKeyProp !== '';
	if (storageKeyProp != null && !storageKeyUsable) {
		reportAuthoringMistake(`[CompactSelect] storageKey ${typeof storageKeyProp === 'string' ? '""' : String(storageKeyProp)} is ignored: it must be a non-empty text (the localStorage key).`);
	} else if (storageKeyUsable && urlParam == null) {
		reportAuthoringMistake(`[CompactSelect] storageKey "${storageKeyProp}" is ignored without urlParam: only a URL-backed select remembers its choice.`);
	}
	const restored = useStoredUrlChoice({
		storageKey: storageKeyUsable && urlParam != null ? storageKeyProp : undefined,
		urlValue,
		setUrlValue,
		optionValues: options.map(opt => opt.value),
		defaultValue,
	});
	const value = urlParam != null ? urlValue ?? restored ?? defaultValue ?? '' : valueProp;
	// A value no option carries (hand-edited link, changed options) would otherwise show the first option while the
	// page still uses that value. The empty text is "nothing chosen" and keeps its existing display.
	const unlisted = urlParam != null && typeof value === 'string' && value !== '' && !options.some(opt => opt.value === value);
	// The empty choice removes the param (no dangling `?range=`) when an absent param would show the same thing. With a default or a stored
	// choice an absent param shows something else, so the empty text must stay written for the placeholder to be selectable.
	const emptyIsAbsence = (defaultValue === undefined || defaultValue === '') && !(storageKeyUsable && urlParam != null);
	const onChange = urlParam != null ? (next: string) => setUrlValue(next === '' && emptyIsAbsence ? null : next) : onChangeProp;
	const select = (
		<span className="relative inline-flex">
			{/* violations-suppress: react/no-raw-input CompactSelect IS the atomic wrapper for this select interaction, as PageSizeSelect is for pagination */}
			<select
				value={value}
				onChange={e => {
					if (!isBusy) {
						onChange(e.target.value);
					}
				}}
				aria-busy={isBusy ? true : undefined}
				className={`${COMPACT_CONTROL_BASE} ${sizeClasses.select}${isBusy ? ' pointer-events-none' : ''}`}
				aria-label={ariaLabel}
				aria-describedby={tooltip ? hintId : undefined}
				disabled={disabled}
			>
				{placeholder !== undefined && <option value="">{placeholder}</option>}
				{unlisted && (
					<option value={value} disabled>
						{`Unknown: ${value}`}
					</option>
				)}
				{options.map(opt => (
					<option key={opt.value} value={opt.value}>
						{opt.label}
					</option>
				))}
			</select>
			<SelectTrailingIcon busy={isBusy} className={`${COMPACT_CHEVRON_BASE} ${sizeClasses.chevron}`} />
		</span>
	);
	// The tooltip wraps a span, not the select: the description is wired to the select here instead.
	return tooltip ? (
		<Tooltip content={tooltip} describe={false}>
			{select}
			<span id={hintId} className="sr-only">{tooltip}</span>
		</Tooltip>
	) : select;
}
