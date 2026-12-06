import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { HeatGrid, type HeatGridColumn, type HeatGridRow } from './HeatGrid.js';

const meta: Meta<typeof HeatGrid> = {
    title: 'Display/HeatGrid',
    component: HeatGrid,
    parameters: { layout: 'padded' },
};
export default meta;
type Story = StoryObj<typeof HeatGrid>;

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const columns: HeatGridColumn[] = days.map((d, i) => ({ id: d, label: d, muted: i >= 5 }));
const counts = [
    [0, 0, 0, 0, 0, 0, 0],
    [2, 3, 1, 2, 4, 0, 0],
    [14, 18, 20, 16, 12, 1, 0],
    [25, 31, 28, 30, 22, 2, 1],
    [9, 12, 15, 11, 8, 0, 0],
];
const rows: HeatGridRow[] = counts.map((line, h) => ({
    id: `h${h}`,
    label: `${String(h + 8).padStart(2, '0')}:00`,
    cells: line.map((n, i) => ({ value: n, text: n > 0 ? String(n) : '', title: `${days[i]} ${String(h + 8).padStart(2, '0')}:00: ${n}` })),
}));

export const Default: Story = { render: () => <HeatGrid columns={columns} rows={rows} ariaLabel="Counts by weekday and hour" /> };

const groups = ['Alpha', 'Beta', 'Gamma'];
const matrix = [
    [6.2, 1.1, 0.4],
    [1.1, 4.8, 0.9],
    [0.4, 0.9, 7.5],
];
export const Matrix: Story = {
    render: () => (
        <HeatGrid
            ariaLabel="Average between groups"
            columns={groups.map((g) => ({ id: g, label: g, note: '(4)' }))}
            rows={groups.map((g, i) => ({
                id: g,
                label: g,
                note: '(4)',
                cells: groups.map((_, j) => ({ value: matrix[i]![j]!, text: matrix[i]![j]!.toFixed(1), hue: i === j ? 'primary' : 'warning' })),
            }))}
        />
    ),
};

export const Empty: Story = { render: () => <HeatGrid columns={[]} rows={[]} emptyText="No group." /> };
