import { Check } from 'lucide-react';
import React from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';

import { Button } from '../buttons/_Button.js';
import { RadioSwatches } from '../toggles/_RadioSwatches.js';

export interface ColorOption {
	value: string;
	label: string;
	/** The colour to draw: `#rgb`, `#rrggbb`, `rgb()`, `rgba()`, `hsl()`, `hsla()` or `var(--token)` (with an optional colour fallback: `var(--token, #2563eb)`). Without it the named palette is used (blue, violet, orange, green, rose, teal), grey for another name. */
	color?: string;
	/** The option that means "no colour": it draws a mark instead of a dot. */
	none?: boolean;
}

export interface ColorPickerProps {
	label: string;
	options: ColorOption[];
	value: string;
	onChange: (v: string) => void;
	/**
	 * A radio group: the options are `radio` (`aria-checked`, one tab stop on the checked one, arrow keys pick the next and the previous, wrapping), smaller, and each swatch carries its value in `data-swatch`.
	 * Without it the options are buttons with `aria-pressed`. @default false
	 */
	radio?: boolean;
	/**
	 * Only with `radio`: each swatch becomes a bordered full-width row button showing the colour dot, then the option label as text, then a check icon when selected.
	 * The accessible name stays the label, and the roving tab stop and arrow keys are unchanged. Without `radio` it is reported and ignored. @default false
	 */
	labels?: boolean;
	/** Shows no caption: the label stays the accessible name of the group (read by screen readers, nothing visible), so the picker can sit inline beside a switch or a name. @default false */
	hideLabel?: boolean;
}

// violations-suppress-start: no-non-atomic-color-map ColorPicker color swatches are the data being displayed, not status->color mappings
const colorBgMap: Record<string, string> = {
	blue: 'bg-blue-500',
	violet: 'bg-violet-500',
	orange: 'bg-orange-500',
	green: 'bg-green-500',
	rose: 'bg-rose-500',
	teal: 'bg-teal-500',
};
// violations-suppress-end: no-non-atomic-color-map

const swatchBaseClass = 'relative flex h-9 w-9 items-center justify-center rounded-full transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-400 cursor-pointer';
// `ring-content`, not a pair of palette greys switched by a dark variant: the selection ring has to contrast with
// whatever surface is behind it, which is exactly what the content token already tracks - and a
// dark: variant would ignore a ThemeScope that re-asserted light.
const swatchActiveClass = 'ring-2 ring-offset-2 ring-content scale-110';
const swatchInactiveClass = 'hover:scale-105';

/**
 * @registryCategory atomic
 * @registryTags field picker
 * @registryBind formData onChange
 */
export function ColorPicker({ label, options, value, onChange, radio = false, labels = false, hideLabel = false }: ColorPickerProps) {
	const labelId = React.useId();
	if (radio) {
		return <RadioSwatches label={label} labelId={labelId} options={options} value={value} onChange={onChange} labels={labels === true} hideLabel={hideLabel === true} />;
	}
	if (labels) {
		reportAuthoringMistake('[ColorPicker] `labels` only applies with `radio`: the swatches stay without text. Add `radio: true` or remove `labels`.');
	}
	return (
		<div>
			<p id={labelId} className={hideLabel === true ? 'sr-only' : 'mb-3 text-sm text-muted'}>{label}</p>
			<div role="group" aria-labelledby={labelId} className="flex gap-3">
				{options.map(({ value: optValue, label: optLabel }) => {
					const isActive = value === optValue;
					const bg = colorBgMap[optValue] ?? 'bg-gray-500';
					return (
						<Button
							key={optValue}
							type="button"
							variant="ghost"
							size="none"
							onClick={() => onChange(optValue)}
							aria-label={optLabel}
							aria-pressed={isActive}
							title={optLabel}
							className={[swatchBaseClass, bg, isActive ? swatchActiveClass : swatchInactiveClass].join(' ')}
						>
							{isActive && (
								<Check className="h-4 w-4 text-white drop-shadow" />
							)}
						</Button>
					);
				})}
			</div>
		</div>
	);
}
