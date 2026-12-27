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
// The shade is only a look: a weekend column says so in its label too.
const columns: HeatGridHeader[] = days.map((d, i) => ({ key: d, muted: i >= 5, note: i >= 5 ? '(off)' : undefined }));
const counts = [
	[0, 0, 0, 0, 0, 0, 0],
	[2, 3, 1, 2, 4, 0, 0],
	[14, 18, 20, 16, 12, 1, 0],
	[25, 31, 28, 30, 22, 2, 1],
	[9, 12, 15, 11, 8, 0, 0],
];
const hours: HeatGridData = counts.flatMap((line, h) =>
	line.map((n, i) => ({ row: `${String(h + 8).padStart(2, '0')}:00`, column: days[i]!, value: n, text: n > 0 ? String(n) : '', title: `${n} events` }))
);

// Hover a cell or Tab to one that has a title: the tooltip is the one of the charts.
export const Default: Story = { render: () => <HeatGrid data={hours} columns={columns} ariaLabel="Counts by day and hour" /> };

const groups = ['Alpha', 'Beta', 'Gamma'];
const matrix = [
	[6.2, 1.1, 0.4],
	[1.1, 4.8, 0.9],
	[0.4, 0.9, 7.5],
];
// The hue is decoration: the diagonal says so in the note, not only with the colour.
const pairs: HeatGridData = groups.flatMap((g, i) =>
	groups.map((h, j) => ({ row: g, column: h, value: matrix[i]![j]!, text: matrix[i]![j]!.toFixed(1), note: i === j ? 'self' : undefined, hue: i === j ? ('primary' as const) : ('warning' as const) }))
);

export const Matrix: Story = {
	render: () => <HeatGrid data={pairs} ariaLabel="Average between groups" rows={groups.map(key => ({ key, note: '(4)' }))} columns={groups.map(key => ({ key, note: '(4)' }))} />,
};

export const CustomKeys: Story = {
	render: () => (
		<HeatGrid
			data={[
				{ line: 'A', slot: 'AM', n: 3 },
				{ line: 'A', slot: 'PM', n: 6 },
				{ line: 'B', slot: 'AM', n: 1 },
			]}
			rowKey="line"
			columnKey="slot"
			valueKey="n"
		/>
	),
};
export const Loading: Story = { render: () => <HeatGrid data={undefined} /> };
export const Empty: Story = { render: () => <HeatGrid data={[]} emptyMessage="No group." /> };
