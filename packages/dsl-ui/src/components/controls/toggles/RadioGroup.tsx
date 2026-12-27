import { Circle, CircleDot } from 'lucide-react';
import React, { useId } from 'react';
import * as RadixRadioGroup from '@radix-ui/react-radio-group';
import { classFor } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';
import { renderIconProp } from '@dsl-ui/components/display/icons/renderIconProp.js';
import { Tooltip } from '@dsl-ui/components/overlay/Tooltip.js';

export interface RadioOption {
	value: string;
	label: string;
	/** Muted second line under the label (what the choice does). Linked to the radio with aria-describedby. */
	description?: string;
	disabled?: boolean;
	/** An icon name drawn before the label (the list of `Badge` and `Section`), hidden from assistive technology: the label is the name of the choice. */
	icon?: string;
	/** A hint shown on hover and on keyboard focus of the option, for a choice that shows its title only (no visible description). */
	tooltip?: string;
}

export interface RadioGroupProps {
	options: RadioOption[];
	value: string;
	onChange: (value: string) => void;
	label?: string;
	/** Keeps the label as the accessible name of the group but does not draw it (the surrounding text already says it). */
	hideLabel?: boolean;
	orientation?: 'vertical' | 'horizontal';
}

// The radio is drawn by an icon, one per state (Circle, CircleDot): an SVG has a size and is centred by its own viewBox, so it holds at any browser zoom (the CSS ring with a dot span did not).
const ITEM_BASE_CLASS =
	'appearance-none h-5 w-5 rounded-full bg-transparent p-0 border-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-solid)] focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center justify-center flex-shrink-0 cursor-pointer';
const ICON_CLASS = 'h-5 w-5';

const LEGEND_CLASS = 'text-sm font-medium text-content mb-2';

const LABEL_ENABLED_CLASS = 'flex items-center gap-2 text-sm text-content cursor-pointer';
const LABEL_DISABLED_CLASS = 'flex items-center gap-2 text-sm text-content opacity-50 cursor-not-allowed';

const ORIENTATION_CLASS: Record<NonNullable<RadioGroupProps['orientation']>, string> = {
	vertical:   'flex flex-col gap-2',
	horizontal: 'flex flex-row flex-wrap gap-4',
};

/**
 * @registryCategory atomic
 * @registryTags radio group field
 * @registryBind formData onChange
 */
export function RadioGroup({
	options,
	value,
	onChange,
	label,
	hideLabel = false,
	orientation = 'vertical',
}: RadioGroupProps) {
	const legendId = useId();
	return (
		<fieldset className="border-0 p-0 m-0">
			{label && <legend id={legendId} className={hideLabel ? 'sr-only' : LEGEND_CLASS}>{label}</legend>}
			<RadixRadioGroup.Root aria-labelledby={label ? legendId : undefined} value={value} onValueChange={onChange} orientation={orientation}>
				<div className={classFor('RadioGroup', 'orientation', orientation, ORIENTATION_CLASS, 'vertical')}>
					{options.map((opt) => {
						const row = (
						<label
							key={opt.value}
							className={opt.disabled ? LABEL_DISABLED_CLASS : LABEL_ENABLED_CLASS}
						>
							<RadixRadioGroup.Item
								value={opt.value}
								disabled={opt.disabled}
								aria-describedby={opt.description ? `${legendId}-${opt.value}-description` : undefined}
								className={ITEM_BASE_CLASS}
							>
								{value === opt.value ? <CircleDot className={`${ICON_CLASS} text-[var(--color-primary-solid)]`} aria-hidden="true" /> : <Circle className={`${ICON_CLASS} text-muted`} aria-hidden="true" />}
							</RadixRadioGroup.Item>
							{opt.icon !== undefined && opt.icon !== '' && (
								<span data-radio-option-icon="" aria-hidden="true" className="inline-flex shrink-0 text-muted">
									{renderIconProp(opt.icon, `RadioGroup option "${opt.value}"`)}
								</span>
							)}
							{opt.description ? (
								<span className="flex flex-col">
									<span>{opt.label}</span>
									<span id={`${legendId}-${opt.value}-description`} className="text-xs text-muted">{opt.description}</span>
								</span>
							) : (
								<span>{opt.label}</span>
							)}
						</label>
						);
						return opt.tooltip ? <Tooltip key={opt.value} content={opt.tooltip}>{row}</Tooltip> : row;
					})}
				</div>
			</RadixRadioGroup.Root>
		</fieldset>
	);
}
