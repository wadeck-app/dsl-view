import type { Meta, StoryObj } from '@storybook/react';

import { Gantt, type GanttData } from './Gantt.js';

const meta: Meta<typeof Gantt> = {
	title: 'Display/Gantt',
	component: Gantt,
	parameters: { layout: 'padded' },
};
export default meta;
type Story = StoryObj<typeof Gantt>;

const ticks = [0, 30, 60, 90].map(v => ({ value: v, label: `${v} s` }));
const seconds = (v: number): string => `${v} s`;

const stages: GanttData = [
	{ row: 'Build', start: 0, end: 35, endText: '35 s', title: 'Build: 35 s' },
	{ row: 'Test', start: 35, end: 80, endText: '45 s', color: 'var(--color-success)', title: 'Test: 45 s' },
	{ row: 'Package', start: 80, end: 90, endText: '10 s' },
];

// The drawing follows the width of its box. Hover a row, or Tab to it: the tooltip is the one of the other charts.
export const Default: Story = { render: () => <Gantt data={stages} ticks={ticks} formatValue={seconds} ariaLabel="Stages of a run" /> };

export const WithReferenceAndFailure: Story = {
	render: () => (
		<Gantt
			ariaLabel="Latest run against the reference"
			ticks={ticks}
			formatValue={seconds}
			max={120}
			data={[
				{ row: 'Build', start: 0, end: 40, variant: 'outline' },
				{ row: 'Build', start: 0, end: 35, endText: '35 s' },
				{ row: 'Test', start: 35, end: 100, variant: 'outline' },
				{ row: 'Test', start: 35, end: 110, tone: 'danger', endText: 'failed' },
			]}
		/>
	),
};

export const CustomKeys: Story = {
	render: () => (
		<Gantt
			data={[
				{ task: 'Draft', from: 0, to: 4 },
				{ task: 'Review', from: 4, to: 6 },
			]}
			rowKey="task"
			startKey="from"
			endKey="to"
			ticks={[
				{ value: 0, label: 'Day 0' },
				{ value: 6, label: 'Day 6' },
			]}
		/>
	),
};

const DAY = 86_400_000;
const start = Date.UTC(2026, 2, 2);
const day = (n: number): number => start + n * DAY;
const dayLabel = (value: number): string => new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });

// Dates: the axis is a number, so give timestamps and write the labels yourself.
export const DatesAsTimestamps: Story = {
	render: () => (
		<Gantt
			ariaLabel="Release plan"
			min={day(0)}
			max={day(14)}
			ticks={[0, 7, 14].map(n => ({ value: day(n), label: dayLabel(day(n)) }))}
			formatValue={dayLabel}
			data={[
				{ row: 'Design', start: day(0), end: day(5) },
				{ row: 'Build', start: day(4), end: day(11), endText: '7 days' },
				{ row: 'Ship', start: day(11), end: day(13) },
			]}
		/>
	),
};

export const LongNames: Story = {
	render: () => (
		<Gantt
			data={[
				{ row: 'An unusually long stage name that does not fit', start: 0, end: 30 },
				{ row: 'Short', start: 10, end: 60 },
			]}
			ticks={ticks}
		/>
	),
};

export const Loading: Story = { render: () => <Gantt data={undefined} /> };
export const Empty: Story = { render: () => <Gantt data={[]} emptyMessage="No stage to show." /> };
