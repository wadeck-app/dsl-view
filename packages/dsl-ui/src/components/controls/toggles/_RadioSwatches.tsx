import { Ban, Check } from 'lucide-react';
import React from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';

import { Button } from '../buttons/_Button.js';
import type { ColorOption } from '../pickers/ColorPicker.js';

// A plain colour only: a value that is not one is reported and not written into the style.
const PLAIN_COLOR = /^(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla)\([0-9a-z\s.,%/-]+\)|var\(--[a-z0-9-]+(,\s*(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla)\([0-9a-z\s.,%/-]+\)))?\))$/i;

// A bordered row per option (`labels`): dot, text, check. Full class names: Tailwind reads source text.
// @formatter:off
const labelRowBase = 'flex w-full items-center gap-2 rounded border px-2 py-1 text-left text-sm text-content cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary';
const labelRowChecked = 'border-primary ring-1 ring-primary';
const labelRowIdle = 'border-border hover:bg-muted-bg';
// @formatter:on

export function RadioSwatches({ label, labelId, options, value, onChange, labels, hideLabel }: { label: string; labelId: string; options: ColorOption[]; value: string; onChange: (v: string) => void; labels: boolean; hideLabel: boolean }) {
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
