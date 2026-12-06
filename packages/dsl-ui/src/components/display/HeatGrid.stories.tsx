import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { HeatGrid, type HeatGridData, type HeatGridHeader } from './HeatGrid.js';

const meta: Meta<typeof HeatGrid> = {
    title: 'Display/HeatGrid',
    component: HeatGrid,
    parameters: { layout: 'padded' },
};
export default meta;
type Story = StoryObj<typeof HeatGrid>;

const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const columns: HeatGridHeader[] = days.map((d, i) => ({ key: d, muted: i >= 5 }));
const counts = [
    [0, 0, 0, 0, 0, 0, 0],
    [2, 3, 1, 2, 4, 0, 0],
    [14, 18, 20, 16, 12, 1, 0],
    [25, 31, 28, 30, 22, 2, 1],
    [9, 12, 15, 11, 8, 0, 0],
];
const hours: HeatGridData = counts.flatMap((line, h) =>
    line.map((n, i) => ({ row: `${String(h + 8).padStart(2, '0')}:00`, column: days[i]!, value: n, text: n > 0 ? String(n) : '', title: `${days[i]} ${String(h + 8).padStart(2, '0')}:00: ${n}` })),
);

export const Default: Story = { render: () => <HeatGrid data={hours} columns={columns} ariaLabel="Counts by day and hour" /> };

const groups = ['Alpha', 'Beta', 'Gamma'];
const matrix = [
    [6.2, 1.1, 0.4],
    [1.1, 4.8, 0.9],
    [0.4, 0.9, 7.5],
];
const pairs: HeatGridData = groups.flatMap((g, i) => groups.map((h, j) => ({ row: g, column: h, value: matrix[i]![j]!, text: matrix[i]![j]!.toFixed(1), hue: (i === j ? 'primary' : 'warning') as 'primary' | 'warning' })));

export const Matrix: Story = {
    render: () => <HeatGrid data={pairs} ariaLabel="Average between groups" rows={groups.map((key) => ({ key, note: '(4)' }))} columns={groups.map((key) => ({ key, note: '(4)' }))} />,
};

export const CustomKeys: Story = { render: () => <HeatGrid data={[{ line: 'A', slot: 'AM', n: 3 }, { line: 'A', slot: 'PM', n: 6 }, { line: 'B', slot: 'AM', n: 1 }]} rowKey="line" columnKey="slot" valueKey="n" /> };
export const Loading: Story = { render: () => <HeatGrid data={undefined} /> };
export const Empty: Story = { render: () => <HeatGrid data={[]} emptyMessage="No group." /> };
