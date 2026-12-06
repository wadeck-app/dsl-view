import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { Ghost, GhostScope, useGhost, type GhostShape } from './Ghost.js';

const meta: Meta<typeof Ghost> = {
    title: 'Display/Ghost',
    component: Ghost,
    parameters: { layout: 'padded' },
    argTypes: { shape: { control: 'select', options: ['panel', 'table', 'cards', 'chart', 'lines', 'bar'] } },
};
export default meta;
type Story = StoryObj<typeof Ghost>;

export const Default: Story = { args: { what: 'the orders' } };
export const Table: Story = { args: { what: 'the orders', shape: 'table', rows: 4 } };
export const Cards: Story = { args: { what: 'the totals', shape: 'cards' } };
export const Chart: Story = { args: { what: 'the trend', shape: 'chart' } };

export const AllShapes: Story = {
    render: () => (
        <div className="flex flex-col gap-6">
            {(['panel', 'table', 'cards', 'chart', 'lines', 'bar'] as GhostShape[]).map((s) => (
                <Ghost key={s} what={s} shape={s} rows={3} />
            ))}
        </div>
    ),
};

function Summary({ orders }: { orders: number | null }) {
    const ghost = useGhost();
    return (
        <div className="rounded-lg border border-border bg-surface p-3 text-sm text-content">
            <div className="font-medium">Orders</div>
            {ghost ? <span className="mt-2 block h-4 w-24 animate-pulse rounded bg-muted-bg" /> : <div>{orders} this week</div>}
        </div>
    );
}

export const ScopeOverARealComponent: Story = {
    render: () => (
        <div className="flex flex-col gap-4">
            <GhostScope><Summary orders={null} /></GhostScope>
            <Summary orders={42} />
        </div>
    ),
};
