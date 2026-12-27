import React, { useId, useRef, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { ChevronDown } from 'lucide-react';

import { useWarnMissingOnSolidToken } from '@dsl-ui/utils/colors/onSolidToken.js';

import { LIST_CONTENT_CLASS, modalBodyOf, useListSide } from './_listParts.js';

const PILL_CLASS =
	'inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-2 py-0.5 text-xs font-medium';

const CONTAINER_BASE =
	'relative pr-8 mt-1 min-h-[38px] w-full rounded border bg-surface text-content px-3 py-2 text-sm flex flex-wrap gap-1 items-center focus:outline-none focus:ring-1 focus:ring-primary';

// The footer of the list: the pick stays open to tick several options, so closing it is one visible click.
const DONE_CLASS = 'sticky bottom-0 w-full border-t border-border bg-surface px-3 py-2 text-right text-sm font-medium text-primary hover:bg-muted-bg cursor-pointer';

export interface FieldMultiSelectOption {
	value: string;
	label: string;
}

export interface FieldMultiSelectProps {
	name?: string;
	label: string;
	description?: string;
	/** Small muted text under the field (a format, a hint). It describes the control (aria-describedby). `description` sits above the field. */
	helpText?: string;
	required?: boolean;
	error?: string;
	disabled?: boolean;
	value: string[];
	onChange: (values: string[]) => void;
	options: FieldMultiSelectOption[];
	placeholder?: string;
	maxSelected?: number;
}

/**
 * @registryCategory atomic
 * @registryTags field multi-select
 * @registryBind formData onChange
 */
export function FieldMultiSelect({
	name,
	label,
	description,
	helpText,
	required,
	error,
	disabled,
	value,
	onChange,
	options,
	placeholder = 'Select...',
	maxSelected,
}: FieldMultiSelectProps) {
	const [open, setOpen] = useState(false);
	// The active option of the open list is the text-on-solid fill.
	useWarnMissingOnSolidToken(open);
	const [activeIndex, setActiveIndex] = useState(0);
	const containerRef = useRef<HTMLDivElement>(null);
	const listSide = useListSide(open, containerRef.current);
	const id = useId();

	function toggleOption(optValue: string) {
		if (value.includes(optValue)) {
			onChange(value.filter(v => v !== optValue));
		} else {
			if (maxSelected !== undefined && value.length >= maxSelected) {
				return;
			}
			onChange([...value, optValue]);
		}
	}

	function removeTag(optValue: string, e: React.MouseEvent) {
		e.stopPropagation();
		onChange(value.filter(v => v !== optValue));
	}

	function clearAll(e: React.MouseEvent) {
		e.stopPropagation();
		onChange([]);
	}

	function handleContainerClick() {
		if (disabled) {
			return;
		}
		setOpen(o => !o);
	}

	function handleContainerKeyDown(e: React.KeyboardEvent) {
		// tabIndex -1 keeps a disabled field focusable by mouse: it must still not react to the keyboard.
		if (disabled) {
			return;
		}
		if (!open) {
			if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
				e.preventDefault();
				setOpen(true);
				setActiveIndex(0);
			}
			return;
		}
		switch (e.key) {
			case 'ArrowDown':
				e.preventDefault();
				setActiveIndex(i => Math.min(i + 1, options.length - 1));
				break;
			case 'ArrowUp':
				e.preventDefault();
				setActiveIndex(i => Math.max(i - 1, 0));
				break;
			case 'Enter':
			case ' ':
				e.preventDefault();
				if (activeIndex >= 0 && activeIndex < options.length) {
					toggleOption(options[activeIndex].value);
				}
				break;
			case 'Escape':
				e.preventDefault();
				setOpen(false);
				containerRef.current?.focus();
				break;
		}
	}

	const selectedLabels = value.map(v => options.find(o => o.value === v)?.label ?? v);
	const borderClass = error ? 'border-danger' : 'border-border focus:border-primary';
	const disabledClass = disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer';

	return (
		<div>
			<label htmlFor={id} className="block text-sm font-medium text-content">
				{label}
				{required && (
					<span className="ml-1 text-danger" aria-hidden="true">
						*
					</span>
				)}
			</label>
			{description && <p className="mb-1 text-xs text-muted">{description}</p>}

			<Popover.Root open={open} onOpenChange={disabled ? undefined : setOpen}>
				<Popover.Anchor asChild>
					{/* div instead of button to allow nested action buttons (pill removes, clear all) */}
					<div
						ref={containerRef}
						id={id}
						tabIndex={disabled ? -1 : 0}
						role="combobox"
						aria-haspopup="listbox"
						aria-expanded={open}
						aria-required={required}
						aria-invalid={error ? true : undefined}
						aria-describedby={[helpText ? `${id}-help` : null, error ? `${id}-error` : null].filter(Boolean).join(' ') || undefined}
						onClick={handleContainerClick}
						onKeyDown={handleContainerKeyDown}
						className={`${CONTAINER_BASE} ${borderClass} ${disabledClass}`}
					>
						<ChevronDown aria-hidden="true" className={`pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
							{value.length === 0 ? (
							<span className="text-muted">{placeholder}</span>
						) : (
							<>
								{selectedLabels.map((lab, i) => (
									<span key={value[i]} className={PILL_CLASS}>
										{lab}
										{/* A disabled field must not be editable through its pills (same as FieldTags). */}
										{!disabled && (
											<button
												type="button"
												aria-label={`Remove ${lab}`}
												onClick={e => removeTag(value[i], e)}
												className="hover:text-danger focus:outline-none leading-none"
											>
												{/* @formatter:off */}×{/* @formatter:on */}
											</button>
										)}
									</span>
								))}
								{!disabled && (
									<button
										type="button"
										aria-label="Clear all"
										onClick={clearAll}
										className="ml-auto text-muted hover:text-danger focus:outline-none text-xs leading-none"
									>
										{/* @formatter:off */}{'\u2715'}{/* @formatter:on */}
									</button>
								)}
							</>
						)}
					</div>
				</Popover.Anchor>

				<Popover.Portal>
					<Popover.Content
						align="start"
						sideOffset={4}
						onOpenAutoFocus={e => e.preventDefault()}
						// The field is the anchor and toggles itself: a press on it must not also count as outside (it would close, then the click reopen).
						onInteractOutside={e => {
							if (e.target instanceof Node && containerRef.current?.contains(e.target)) {
								e.preventDefault();
							}
						}}
						// Inside a dialog or drawer the list stays within its body: it flips above the field or shrinks and scrolls, and never covers the footer.
						side={listSide}
						collisionBoundary={modalBodyOf(containerRef.current)}
						collisionPadding={8}
						className={LIST_CONTENT_CLASS}
						role="listbox"
						aria-multiselectable="true"
						aria-label={label}
					>
						{options.map((opt, i) => {
							const isSelected = value.includes(opt.value);
							const isMaxReached =
								!isSelected && maxSelected !== undefined && value.length >= maxSelected;
							return (
								<button
									key={opt.value}
									type="button"
									role="option"
									aria-selected={isSelected}
									aria-disabled={isMaxReached}
									disabled={isMaxReached}
									data-active={i === activeIndex ? 'true' : undefined}
									onMouseEnter={() => setActiveIndex(i)}
									onClick={() => toggleOption(opt.value)}
									className={[
										'w-full text-left px-3 py-2 text-sm flex items-center gap-2 text-content',
										isMaxReached
											? 'opacity-40 cursor-not-allowed'
											: 'cursor-pointer hover:bg-muted-bg',
										i === activeIndex ? 'bg-muted-bg' : '',
									].join(' ')}
								>
									<span
										aria-hidden="true"
										className={[
											'w-4 h-4 flex-shrink-0 rounded border flex items-center justify-center text-xs',
											isSelected
												? 'bg-primary border-primary text-on-primary'
												: 'border-border',
										].join(' ')}
									>
										{isSelected && '\u2713'}
									</span>
									{opt.label}
								</button>
							);
						})}
					<button
								type="button"
								onClick={() => {
									setOpen(false);
									containerRef.current?.focus();
								}}
								className={DONE_CLASS}
							>
								Done
							</button>
						</Popover.Content>
				</Popover.Portal>
			</Popover.Root>

			{helpText && <p id={`${id}-help`} className="mt-1 text-xs text-muted">{helpText}</p>}
			{error && (
				<p id={`${id}-error`} className="mt-1 text-xs text-danger" role="alert">
					{error}
				</p>
			)}

			{/* Hidden inputs for native form submission */}
			{name && value.map(v => <input key={v} type="hidden" name={name} value={v} />)}
		</div>
	);
}
