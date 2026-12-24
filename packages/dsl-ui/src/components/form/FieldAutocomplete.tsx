import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { ChevronDown } from 'lucide-react';

import { FieldWrapper } from './FieldWrapper.js';
import { usableOptions } from '@dsl-ui/utils/usableOptions.js';

const inputClass =
	'block w-full rounded border border-border bg-surface text-content px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50 disabled:cursor-not-allowed';

// The list is at most 15rem high and never taller than the room Radix finds inside its boundary (the body of the dialog it sits in, see `data-modal-body`): it scrolls inside, and the footer of the dialog stays uncovered.
const CONTENT_CLASS = 'z-50 w-[var(--radix-popover-trigger-width)] bg-surface border border-border rounded shadow-md max-h-[min(15rem,var(--radix-popover-content-available-height))] overflow-y-auto';
const CHEVRON_CLASS = 'absolute right-1 top-1/2 mt-0.5 -translate-y-1/2 rounded p-1 text-muted hover:text-content focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary disabled:opacity-50 disabled:cursor-not-allowed';

const OPTION_CLASS = 'w-full text-left px-3 py-2 text-sm text-content hover:bg-muted-bg cursor-pointer';

const OPTION_ACTIVE_CLASS = 'bg-muted-bg';

/** No option is highlighted: Enter then keeps the typed text instead of choosing. */
const NO_ACTIVE_OPTION = -1;

export interface FieldAutocompleteOption {
	value: string;
	label: string;
}

export interface FieldAutocompleteProps {
	label: string;
	description?: string;
	/** Small muted text under the field (a format, a hint). It describes the control (aria-describedby). `description` sits above the field. */
	helpText?: string;
	options: FieldAutocompleteOption[];
	value: string;
	onChange: (value: string) => void;
	placeholder?: string;
	disabled?: boolean;
	/** On focus the list shows ALL the options, even when one is chosen (the chosen label would otherwise filter the list to that one option); typing filters again. Default false. */
	showAllOnFocus?: boolean;
	/**
	 * Typed text that is not an option is not kept: on blur, and on Enter with no highlighted row, the input goes back to the label of the chosen option (empty
	 * when none is chosen). A text equal to an option label (any case) is that option and is chosen. Default false: the typed text stays in the input.
	 */
	strict?: boolean;
	/**
	 * Called with the text each time the user types (not when an option is chosen or the value changes from outside): the host can search with it, mostly with
	 * `strict` where the typed text never becomes the value. Code-only: a YAML page cannot pass a function, so the generated entry leaves it unset.
	 */
	onInputChange?: (text: string) => void;
}

/**
 * Text input with a filtered suggestion list (ARIA combobox: the input keeps the focus,
 * ArrowUp/ArrowDown move the highlighted option, Enter chooses it, Escape closes the list).
 *
 * @registryCategory atomic
 * @registryTags field autocomplete search
 * @registryBind formData onChange
 */
export function FieldAutocomplete({
	label,
	description,
	helpText,
	options: optionsProp,
	value,
	onChange,
	placeholder,
	disabled,
	showAllOnFocus = false,
	strict = false,
	onInputChange,
}: FieldAutocompleteProps) {
	// Memoised on the list itself: the sync effect below depends on `options`, a fresh array each render would loop it.
	const options = useMemo(() => usableOptions(optionsProp, 'FieldAutocomplete.options'), [optionsProp]);
	const [inputValue, setInputValue] = useState(() => {
		const match = options.find(o => o.value === value);
		return match ? match.label : value;
	});
	const [open, setOpen] = useState(false);
	const [activeIndex, setActiveIndex] = useState(NO_ACTIVE_OPTION);
	// Set on focus with showAllOnFocus, cleared by the first keystroke: the chosen label is then not a filter.
	const [showAll, setShowAll] = useState(false);
	const isSelectingRef = useRef(false);
	const [wrapperEl, setWrapperEl] = useState<HTMLDivElement | null>(null);
	const listId = useId();

	useEffect(() => {
		const match = options.find(o => o.value === value);
		setInputValue(match ? match.label : value);
	}, [value, options]);

	function matchingOptions(text: string): FieldAutocompleteOption[] {
		return options.filter(o => o.label.toLowerCase().includes(text.toLowerCase()));
	}

	const filteredOptions = showAll ? options : matchingOptions(inputValue);
	const optionId = (index: number) => `${listId}-option-${index}`;
	// The highlight can outlive the list it pointed into (options replaced while open).
	const activeOption = open && activeIndex < filteredOptions.length ? activeIndex : NO_ACTIVE_OPTION;

	useEffect(() => {
		if (activeOption === NO_ACTIVE_OPTION) {
			return;
		}
		// jsdom has no scrollIntoView; real browsers keep the highlighted option visible.
		document.getElementById(optionId(activeOption))?.scrollIntoView?.({ block: 'nearest' });
	});

	function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
		const text = e.target.value;
		setShowAll(false);
		setInputValue(text);
		onInputChange?.(text);
		setActiveIndex(NO_ACTIVE_OPTION);
		// Decide from the NEW text: filteredOptions still reflects the previous keystroke.
		setOpen(text.length > 0 && matchingOptions(text).length > 0);
	}

	function handleFocus() {
		if (isSelectingRef.current) {
			return;
		}
		if (showAllOnFocus) {
			setShowAll(true);
			setActiveIndex(NO_ACTIVE_OPTION);
			setOpen(options.length > 0);
			return;
		}
		if (filteredOptions.length > 0) {
			setOpen(true);
		}
	}

	// `strict`: the typed text is the option whose label it equals (any case), else the chosen label again (empty when nothing is chosen).
	function settleStrictText() {
		const typed = options.find(o => o.label.toLowerCase() === inputValue.toLowerCase());
		if (typed) {
			setInputValue(typed.label);
			if (typed.value !== value) {
				onChange(typed.value);
			}
		} else {
			setInputValue(options.find(o => o.value === value)?.label ?? '');
		}
		setShowAll(false);
		setOpen(false);
		setActiveIndex(NO_ACTIVE_OPTION);
	}

	function handleBlur() {
		if (isSelectingRef.current) {
			return;
		}
		if (strict) {
			settleStrictText();
			return;
		}
		// Leaving the field closes the list, whichever way the focus leaves.
		setOpen(false);
		setActiveIndex(NO_ACTIVE_OPTION);
	}

	// The chevron shows every option (the chosen label would filter the list down to one) or closes the list; the focus stays in the input.
	function toggleList() {
		if (open) {
			setOpen(false);
			setActiveIndex(NO_ACTIVE_OPTION);
			return;
		}
		setShowAll(true);
		setActiveIndex(NO_ACTIVE_OPTION);
		setOpen(options.length > 0);
		wrapperEl?.querySelector('input')?.focus();
	}

	function handleSelect(opt: FieldAutocompleteOption) {
		isSelectingRef.current = true;
		setShowAll(false);
		setInputValue(opt.label);
		onChange(opt.value);
		setOpen(false);
		setActiveIndex(NO_ACTIVE_OPTION);
		setTimeout(() => { isSelectingRef.current = false; }, 100);
	}

	function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			if (filteredOptions.length === 0) {
				return;
			}
			// Keep the caret where it is: the arrows move the highlight, not the cursor.
			e.preventDefault();
			if (!open) {
				setOpen(true);
				setActiveIndex(e.key === 'ArrowDown' ? 0 : filteredOptions.length - 1);
				return;
			}
			const step = e.key === 'ArrowDown' ? 1 : -1;
			// From "nothing highlighted", ArrowDown lands on the first and ArrowUp on the last option.
			const from = activeOption === NO_ACTIVE_OPTION ? (step === 1 ? -1 : filteredOptions.length) : activeOption;
			setActiveIndex((from + step + filteredOptions.length) % filteredOptions.length);
			return;
		}
		if (e.key === 'Enter' && activeOption !== NO_ACTIVE_OPTION) {
			// Choosing must not also submit the surrounding form.
			e.preventDefault();
			handleSelect(filteredOptions[activeOption]!);
			return;
		}
		if (e.key === 'Enter' && strict) {
			settleStrictText();
			return;
		}
		if (e.key === 'Escape' && open) {
			setOpen(false);
			setActiveIndex(NO_ACTIVE_OPTION);
		}
	}

	return (
		<FieldWrapper label={label} description={description} helpText={helpText}>
			{control => (
				<Popover.Root open={open} onOpenChange={setOpen}>
					<div ref={setWrapperEl} className="relative">
					<Popover.Anchor asChild>
						<input
							{...control}
							type="text"
							role="combobox"
							aria-autocomplete="list"
							aria-expanded={open}
							aria-controls={open ? listId : undefined}
							aria-activedescendant={activeOption === NO_ACTIVE_OPTION ? undefined : optionId(activeOption)}
							value={inputValue}
							onChange={handleInputChange}
							onFocus={handleFocus}
							onBlur={handleBlur}
							onKeyDown={handleKeyDown}
							placeholder={placeholder}
							disabled={disabled}
							className={`mt-1 pr-9 ${inputClass}`}
							autoComplete="off"
						/>
					</Popover.Anchor>
					{/* Out of the tab order (the keyboard has ArrowDown and Escape) and it never takes the focus from the input. */}
					<button
						type="button"
						tabIndex={-1}
						disabled={disabled}
						aria-label={open ? 'Hide options' : 'Show options'}
						aria-expanded={open}
						aria-controls={open ? listId : undefined}
						onMouseDown={e => e.preventDefault()}
						onClick={toggleList}
						className={CHEVRON_CLASS}
					>
						<ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
					</button>
					</div>
					<Popover.Portal>
						<Popover.Content
							id={listId}
							role="listbox"
							aria-label={label}
							align="start"
							sideOffset={4}
							// Inside a dialog or drawer the list stays within its body: it flips above the field or shrinks and scrolls, and never covers the footer.
							collisionBoundary={wrapperEl?.closest('[data-modal-body]') ?? undefined}
							collisionPadding={8}
							onOpenAutoFocus={e => e.preventDefault()}
							// A press on the list's scrollbar must not blur the input: with `strict` a blur settles the text.
							onMouseDown={e => e.preventDefault()}
							// The input is the anchor, not a trigger: Radix would count a click on it as outside and close the list it just opened.
							onInteractOutside={e => {
								if (e.target instanceof Element && e.target.id === control.id) e.preventDefault();
							}}
							className={CONTENT_CLASS}
						>
							{filteredOptions.map((opt, index) => (
								<div
									key={opt.value}
									id={optionId(index)}
									role="option"
									aria-selected={opt.value === value}
									onMouseDown={e => e.preventDefault()}
									onClick={() => handleSelect(opt)}
									className={`${OPTION_CLASS} ${index === activeOption ? OPTION_ACTIVE_CLASS : ''}`}
								>
									{opt.label}
								</div>
							))}
						</Popover.Content>
					</Popover.Portal>
				</Popover.Root>
			)}
		</FieldWrapper>
	);
}
