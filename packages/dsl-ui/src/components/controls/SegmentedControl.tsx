import React from 'react';

import { reportAuthoringMistakeByKey } from '@dsl-ui/utils/devDiagnostics.js';
import { Button } from './_Button.js';

export interface SegmentedControlOption {
	value: string;
	label: string;
}

export interface SegmentedControlProps {
	/** Two to five choices, drawn as one joined bar. */
	options: SegmentedControlOption[];
	/** The chosen option value. */
	value: string;
	onChange: (value: string) => void;
	/**
	 * The group's accessible name, required: the bar has no visible label of its own. Named `ariaLabel` because the entries generator skips `aria-*` props.
	 */
	ariaLabel: string;
	size?: 'xs' | 'sm' | 'md';
	disabled?: boolean;
}

// One joined bar: the corners are square except the ends, and each segment overlaps the border of the previous one.
// @formatter:off
const SEGMENT_CLASS = '-ml-px first:ml-0 !rounded-none first:!rounded-l last:!rounded-r focus-visible:z-10';
// @formatter:on
const MIN_OPTIONS = 2;
const MAX_OPTIONS = 5;

/**
 * One choice among two to five, as one joined bar (a priority, a mode): radio semantics, the arrow keys move the choice, only the chosen one is a tab stop.
 * For an on/off state use ToggleButton; for a long list use FieldSelect or RadioGroup; for page sections use Tabs.
 *
 * @registryCategory atomic
 * @registryTags segmented control choice radio field
 * @registryBind formData onChange
 */
export function SegmentedControl({ options, value, onChange, ariaLabel, size, disabled }: SegmentedControlProps) {
	if (options.length < MIN_OPTIONS || options.length > MAX_OPTIONS) {
		reportAuthoringMistakeByKey(`SegmentedControl.count.${ariaLabel}`, () => `[SegmentedControl] "${ariaLabel}" has ${options.length} options: it takes ${MIN_OPTIONS} to ${MAX_OPTIONS} (use RadioGroup or FieldSelect for more, ToggleButton for one).`);
	}
	const seen = new Set<string>();
	for (const option of options) {
		if (seen.has(option.value)) {
			reportAuthoringMistakeByKey(`SegmentedControl.duplicate.${ariaLabel}.${option.value}`, () => `[SegmentedControl] "${ariaLabel}": value "${option.value}" is used twice; the choice could not be told apart.`);
		}
		seen.add(option.value);
	}
	const checkedIndex = options.findIndex(option => option.value === value);
	if (checkedIndex < 0 && options.length > 0) {
		reportAuthoringMistakeByKey(`SegmentedControl.value.${ariaLabel}.${value}`, () => `[SegmentedControl] "${ariaLabel}": value "${value}" is none of the options (${options.map(option => `"${option.value}"`).join(', ')}); nothing is shown as chosen.`);
	}
	// Without a match the first radio is the tab stop, so the group can still be reached with the keyboard.
	const tabStop = checkedIndex < 0 ? 0 : checkedIndex;

	// The choice follows the focus (as the arrow keys of a radio group do): select the target and focus its button.
	function onKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number): void {
		const keys: Record<string, number> = { ArrowRight: index + 1, ArrowDown: index + 1, ArrowLeft: index - 1, ArrowUp: index - 1, Home: 0, End: options.length - 1 };
		const to = keys[event.key];
		if (to === undefined) {
			return;
		}
		event.preventDefault();
		const wrapped = (to + options.length) % options.length;
		const target = options[wrapped];
		if (target === undefined) {
			return;
		}
		onChange(target.value);
		event.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="radio"]')[wrapped]?.focus();
	}

	return (
		<div role="radiogroup" aria-label={ariaLabel} className="inline-flex">
			{options.map((option, index) => (
				<Button
					key={option.value}
					type="button"
					role="radio"
					aria-checked={index === checkedIndex}
					tabIndex={index === tabStop ? 0 : -1}
					variant={index === checkedIndex ? 'primary' : 'secondary'}
					size={size}
					disabled={disabled}
					className={SEGMENT_CLASS}
					onClick={() => onChange(option.value)}
					onKeyDown={event => onKeyDown(event, index)}
				>
					{option.label}
				</Button>
			))}
		</div>
	);
}
