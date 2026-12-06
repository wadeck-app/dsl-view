import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { RangeNav, rangeKeyHandler } from './RangeNav.js';

const meta: Meta<typeof RangeNav> = {
    title: 'Navigation/RangeNav',
    component: RangeNav,
    parameters: { layout: 'padded' },
};
export default meta;
type Story = StoryObj<typeof RangeNav>;

const weeks = ['Mar 3 - Mar 9', 'Mar 10 - Mar 16', 'Mar 17 - Mar 23', 'Mar 24 - Mar 30'];

function Demo() {
    const [i, setI] = useState(1);
    const range = { atStart: i === 0, atEnd: i === weeks.length - 1 };
    const shift = (step: -1 | 1) => setI((n) => n + step);
    return (
        <div className="flex flex-col gap-3">
            <RangeNav label={weeks[i]!} {...range} onShift={shift} onLatest={() => setI(weeks.length - 1)} noun="week" />
            <div tabIndex={0} onKeyDown={rangeKeyHandler(range, shift)} className="rounded border border-border p-3 text-sm text-content">
                Focus here and press the left or right arrow to move.
            </div>
        </div>
    );
}

export const Interactive: Story = { render: () => <Demo /> };
export const AtStart: Story = { args: { label: weeks[0], atStart: true, atEnd: false, onShift: () => undefined, onLatest: () => undefined, noun: 'week' } };
export const AtEnd: Story = { args: { label: weeks[3], atStart: false, atEnd: true, onShift: () => undefined, onLatest: () => undefined, noun: 'week' } };
export const WithoutLatest: Story = { args: { label: 'Page 2', atStart: false, atEnd: false, onShift: () => undefined, noun: 'page' } };
