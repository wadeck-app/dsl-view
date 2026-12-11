import React from 'react';
import * as RadixSwitch from '@radix-ui/react-switch';
import { ToggleLeft, ToggleRight } from 'lucide-react';

export interface SwitchProps {
    label?: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
    disabled?: boolean;
    size?: 'sm' | 'md';
    /** Id of the element that describes the switch. A `Tooltip` around the switch sets it itself. */
    'aria-describedby'?: string;
}

// One icon per state, ToggleLeft (off) and ToggleRight (on): an SVG has its own size and is centred by its viewBox, so it holds at any browser zoom. The focus indicator is an outline on the button.
// @formatter:off
const BUTTON_BASE = 'inline-flex shrink-0 items-center justify-center rounded-full bg-transparent p-0 border-0 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary-solid)] disabled:opacity-50 disabled:cursor-not-allowed';
// @formatter:on
const ICON_SIZE: Record<'sm' | 'md', string> = { sm: 'h-6 w-6', md: 'h-7 w-7' };
const ON_COLOR = 'text-[var(--color-primary-solid)]';
const OFF_COLOR = 'text-muted';

/**
 * @registryCategory atomic
 * @registryTags switch toggle boolean field
 * @registryBind formData onChange
 */
export function Switch({ label, checked, onChange, disabled, size = 'md', 'aria-describedby': describedBy }: SwitchProps) {
    const Icon = checked ? ToggleRight : ToggleLeft;
    return (
        <label className="flex items-center gap-2 cursor-pointer">
            <RadixSwitch.Root checked={checked} onCheckedChange={onChange} disabled={disabled} aria-describedby={describedBy} className={`${BUTTON_BASE} ${ICON_SIZE[size]}`}>
                <Icon className={`${ICON_SIZE[size]} ${checked ? ON_COLOR : OFF_COLOR}`} aria-hidden="true" />
            </RadixSwitch.Root>
            {label && <span className="text-sm text-content">{label}</span>}
        </label>
    );
}
