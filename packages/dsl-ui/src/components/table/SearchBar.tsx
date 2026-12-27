import { Search, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { useOptionalUrlParam } from '@dsl-ui/context/UrlParamContext.js';
import { validatedDataAttributes } from '@dsl-ui/utils/stack/dataAttributes.js';
import { warnUnknownChoice } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';
import { Button } from '../controls/buttons/_Button.js';

// @formatter:off
// 'sm' matches ChipButton's geometry (py-0.5 text-xs, 12px icon) for mixed toolbars.
// 'md' is 38px (py-2 + text-sm + border): the height of a md Button and of the Field* controls and DateRangePicker trigger,
// so a SearchBar beside a text button or a date range aligns without any override.
const SIZE_CLASSES = {
	md: {
		icon: 'h-3.5 w-3.5',
		input: 'px-2 py-2 pl-7 text-sm',
	},
	sm: {
		icon: 'h-3 w-3',
		input: 'px-2 py-0.5 pl-6 text-xs leading-4',
	},
} as const;
const focusExpandClass = 'transition-all duration-200 focus:w-64';
// @formatter:on

export interface SearchBarProps {
	/**
	 * URL search param name backing the text, e.g. "q". When set, SearchBar reads/writes it via
	 * UrlParamContext (see useOptionalUrlParam) and `value`/`onChange` are ignored, so a page can
	 * filter a $sources entry with `$urlParam.q` without any wiring. Requires RouterProvider.
	 */
	urlParam?: string;
	/**
	 * Other URL search params deleted in the same URL update when the text changes, typically
	 * ["page"] so narrowing a filter does not leave a stale page number behind. Requires `urlParam`.
	 */
	resetUrlParams?: string[];
	/** The text. React callers pass it with `onChange`, unless `urlParam` is set; in YAML the generated bound entry sets it from the page variable named by `bind`, do not write it. */
	value?: string;
	/** Called with the new text. React callers pass it with `value`, unless `urlParam` is set; in YAML the generated bound entry sets it (it writes the page variable named by `bind`), do not write it. */
	onChange?: (value: string) => void;
	placeholder?: string;
	/** 0 = call onChange synchronously on every keystroke, no debounce. */
	debounceMs?: number;
	/** Grows the input from its base width to w-64 on focus, then shrinks back on blur. */
	focusExpand?: boolean;
	/** 'md' (default) is the original geometry. 'sm' matches a ChipButton for mixed toolbars. */
	size?: 'sm' | 'md';
	/** The input element, for a page that focuses it (a "/" shortcut). React only. */
	inputRef?: React.Ref<HTMLInputElement>;
	/** Called for the keys typed in the input (Escape to clear, arrows into a list). React only. */
	onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
	/** The id of the list this search filters (aria-controls on the input). */
	ariaControls?: string;
	/** Width of the bar: `sm` 10rem, `md` 13rem (default), `lg` 18rem, `full` fills its container. Ignored with `focusExpand`, which sets its own widths. */
	width?: 'sm' | 'md' | 'lg' | 'full';
	/** The accessible name of the input when the placeholder is not a good one (the placeholder is the default). */
	ariaLabel?: string;
	/** Id of the element that describes the input (aria-describedby). */
	ariaDescribedBy?: string;
	/** Marks the input as holding a value that does not work (`aria-invalid`) and draws the warning border instead of the normal one. @default false */
	invalid?: boolean;
	/** Called when the input loses the focus. React only. Not set by default. */
	onBlur?: React.FocusEventHandler<HTMLInputElement>;
	/** Short text drawn inside the field at the right, before the clear button ("3 of 12"), tabular figures, announced politely (`role="status"`). Nothing is drawn when it is empty or unset. */
	counter?: string;
	/**
	 * Data attributes of the input, one `data-<key>` each (a test hook, a value a script reads). Keys are lowercase words joined by dashes; values are
	 * text, numbers or booleans (written as text). A key or a value of another kind is reported and dropped. None by default.
	 */
	data?: Record<string, string | number | boolean>;
}

const WIDTH_CLASS = { sm: 'w-40', md: 'w-52', lg: 'w-72', full: 'w-full' } as const;

/**
 * @registryCategory composite
 * @registryTags filter search
 * @registryBind formData onChange
 * @requiresOneOf urlParam | bind
 */
export function SearchBar({ urlParam, resetUrlParams, value: valueProp, onChange: onChangeProp, placeholder, debounceMs = 300, focusExpand = false, size = 'md', inputRef, onKeyDown, ariaControls, width = 'md', ariaLabel, ariaDescribedBy, invalid, onBlur, counter, data }: SearchBarProps) {
	const [urlValue, setUrlValue] = useOptionalUrlParam(urlParam, { resetUrlParams });
	if (urlParam == null && (valueProp === undefined || onChangeProp === undefined)) {
		throw new Error('[SearchBar] needs either "urlParam" or both "value" and "onChange" (in YAML: "urlParam" or "bind")');
	}
	const value = urlParam != null ? urlValue ?? '' : valueProp ?? '';
	// An emptied box removes the URL param (no dangling `?q=`).
	const onChange = urlParam != null ? (v: string) => setUrlValue(v === '' ? null : v) : onChangeProp!;
	const [localValue, setLocalValue] = useState(value);
	const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	// An unknown size (`size: large`, an empty value) has no classes: use the default and say which are allowed.
	warnUnknownChoice('SearchBar', 'size', size, SIZE_CLASSES);
	const sizeClasses = SIZE_CLASSES[size] ?? SIZE_CLASSES.md;
	const searchIconClass = `pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-muted ${sizeClasses.icon}`;
	// Only the boolean true switches it on: a YAML string like "false" must not half-apply it.
	const isInvalid = invalid === true;
	const borderClass = isInvalid ? 'border border-warning' : 'border border-border';
	const counterText = typeof counter === 'string' && counter !== '' ? counter : undefined;
	const searchInputClass = `w-full appearance-none rounded ${borderClass} ${counterText === undefined ? '' : 'pr-24 '}bg-surface text-content placeholder-muted focus:outline-none focus:ring-1 focus:ring-border ${sizeClasses.input}`;

	// Sync external value changes (e.g. clear from parent)
	useEffect(() => {
		setLocalValue(value);
	}, [value]);

	// A debounced change still pending when the bar unmounts (navigation) must not fire: with a urlParam it would
	// write the stale text into the URL of the page the user just moved to.
	useEffect(() => {
		return () => {
			if (timerRef.current !== null) {
				clearTimeout(timerRef.current);
			}
		};
	}, []);

	function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
		const next = e.target.value;
		setLocalValue(next);

		if (debounceMs <= 0) {
			onChange(next);
			return;
		}

		if (timerRef.current !== null) {
			clearTimeout(timerRef.current);
		}
		timerRef.current = setTimeout(() => {
			onChange(next);
		}, debounceMs);
	}

	function handleClear() {
		if (timerRef.current !== null) {
			clearTimeout(timerRef.current);
		}
		setLocalValue('');
		onChange('');
	}

	return (
		<div role="search" className={focusExpand ? 'relative flex items-center' : `relative flex items-center ${WIDTH_CLASS[width] ?? WIDTH_CLASS.md}`}>
			<Search
				className={searchIconClass}
				aria-hidden="true"
			/>
			{/* violations-suppress: react/no-raw-input SearchBar IS the atomic search-input wrapper - this is intentional, mirrors Button.tsx */}
			<input
				// A DSL page can write any value for these React-only props: only a ref (function or object) and a function are used.
				ref={typeof inputRef === 'function' || (typeof inputRef === 'object' && inputRef !== null) ? inputRef : undefined}
				type="search"
				aria-label={ariaLabel || placeholder || 'Search'}
				aria-describedby={ariaDescribedBy}
				aria-controls={ariaControls}
				aria-invalid={isInvalid ? true : undefined}
				{...validatedDataAttributes('SearchBar', data)}
				onKeyDown={typeof onKeyDown === 'function' ? onKeyDown : undefined}
				onBlur={typeof onBlur === 'function' ? onBlur : undefined}
				placeholder={placeholder}
				value={localValue}
				onChange={handleChange}
				className={focusExpand ? `${searchInputClass.replace('w-full', 'w-48')} ${focusExpandClass}` : searchInputClass}
			/>
			{counterText !== undefined && (
				<span role="status" className={`pointer-events-none absolute ${localValue.length > 0 ? 'right-9' : 'right-2'} text-xs tabular-nums text-muted`}>
					{counterText}
				</span>
			)}
			{localValue.length > 0 && (
				<Button
					type="button"
					variant="ghost"
					size="sm"
					onClick={handleClear}
					aria-label="Clear search"
					className="absolute right-2 h-5 w-5 p-0"
				>
					<X className="h-3.5 w-3.5" aria-hidden="true" />
				</Button>
			)}
		</div>
	);
}
