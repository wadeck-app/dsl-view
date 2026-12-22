import { Ban, Check } from 'lucide-react';
import React from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/devDiagnostics.js';

import { Button } from '../controls/_Button.js';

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

// A plain colour only: a value that is not one is reported and not written into the style.
const PLAIN_COLOR = /^(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla)\([0-9a-z\s.,%/-]+\)|var\(--[a-z0-9-]+(,\s*(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla)\([0-9a-z\s.,%/-]+\)))?\))$/i;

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

// A bordered row per option (`labels`): dot, text, check. Full class names: Tailwind reads source text.
// @formatter:off
const labelRowBase = 'flex w-full items-center gap-2 rounded border px-2 py-1 text-left text-sm text-content cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary';
const labelRowChecked = 'border-primary ring-1 ring-primary';
const labelRowIdle = 'border-border hover:bg-muted-bg';
// @formatter:on

function RadioSwatches({ label, labelId, options, value, onChange, labels, hideLabel }: { label: string; labelId: string; options: ColorOption[]; value: string; onChange: (v: string) => void; labels: boolean; hideLabel: boolean }) {
	const move = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
		const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
		if (step === 0) {
			return;
		}
		event.preventDefault();
		const nextIndex = (index + step + options.length) % options.length;
		const next = options[nextIndex];
		if (next !== undefined) {
			onChange(next.value);
			event.currentTarget.closest('[role="radiogroup"]')?.querySelectorAll<HTMLElement>('[role="radio"]')[nextIndex]?.focus();
		}
	};
	return (
		<div>
			<p id={labelId} className={hideLabel ? 'sr-only' : 'mb-1 text-xs font-semibold text-muted'}>{label}</p>
			<div role="radiogroup" aria-labelledby={labelId} className={labels ? 'flex flex-col gap-1' : 'flex flex-wrap gap-1'}>
				{options.map(({ value: optValue, label: optLabel, color, none }, index) => {
					const checked = value === optValue;
					let dotColor: string | undefined;
					if (color !== undefined && !none) {
						if (PLAIN_COLOR.test(color)) {
							dotColor = color;
						} else {
							reportAuthoringMistake(`[ColorPicker] option "${optValue}": color "${color}" is not a plain CSS colour (#hex, rgb(), hsl() or var(--token)). The swatch stays grey.`);
						}
					}
					return (
						<Button
							key={optValue}
							type="button"
							variant="ghost"
							size="none"
							role="radio"
							aria-checked={checked}
							aria-label={optLabel}
							title={optLabel}
							data-swatch={optValue}
							tabIndex={checked ? 0 : -1}
							onClick={() => onChange(optValue)}
							onKeyDown={(event: React.KeyboardEvent<HTMLButtonElement>) => move(event, index)}
							className={labels ? [labelRowBase, checked ? labelRowChecked : labelRowIdle].join(' ') : ['inline-flex h-6 w-6 items-center justify-center rounded border cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary', checked ? 'border-primary ring-1 ring-primary' : 'border-border hover:bg-muted-bg'].join(' ')}
						>
							{none ? (
								<Ban className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
							) : (
								<span aria-hidden="true" className={['inline-flex h-3.5 w-3.5 items-center justify-center rounded-full border border-border', dotColor === undefined ? 'bg-gray-500' : ''].join(' ')} {...(dotColor === undefined ? {} : { style: { backgroundColor: dotColor } })}>
									{checked && !labels && <Check className="h-2.5 w-2.5 text-white drop-shadow" />}
								</span>
							)}
							{labels && <span className="min-w-0 flex-1 truncate">{optLabel}</span>}
							{labels && checked && <Check data-label-check="" className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />}
						</Button>
					);
				})}
			</div>
		</div>
	);
}
