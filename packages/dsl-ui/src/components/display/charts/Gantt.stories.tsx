import type { Meta, StoryObj } from '@storybook/react';
import React from 'react';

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
const dayLabel = (value: number): string => new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(value));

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

// A row is a button once onSelect is given: click, Enter or Space picks it, the arrow keys, Home and End move between rows. The host owns the selection (selected).
function SelectableDemo() {
	const [picked, setPicked] = React.useState<string | undefined>('Test');
	return (
		<div className="flex flex-col gap-2">
			<Gantt data={stages} ticks={ticks} formatValue={seconds} ariaLabel="Pick a stage" selected={picked} onSelect={setPicked} />
			<p className="text-xs text-muted">Selected: {picked ?? 'none'}</p>
		</div>
	);
}
export const SelectableRows: Story = { render: () => <SelectableDemo /> };

// defaultSelected: the component follows the clicks on its own, starting from the given row.
export const SelectableUncontrolled: Story = {
	render: () => <Gantt data={stages} ticks={ticks} formatValue={seconds} ariaLabel="Pick a stage" defaultSelected="Build" onSelect={() => undefined} />,
};

// statusKey names an icon (check, x, play...); statusLabelKey gives its words to a screen reader and to the tooltip.
export const StatusIcons: Story = {
	render: () => (
		<Gantt
			ariaLabel="Subagents"
			ticks={ticks}
			formatValue={seconds}
			statusKey="icon"
			statusLabelKey="state"
			data={[
				{ row: 'Planner', start: 0, end: 30, icon: 'check', state: 'Done' },
				{ row: 'Implementer', start: 30, end: 75, icon: 'play', state: 'Running' },
				{ row: 'Reviewer', start: 75, end: 90, icon: 'x', state: 'Failed', tone: 'danger', endText: 'failed' },
			]}
		/>
	),
};

// tooltipKey: a text per span, written under the line of its span in the tooltip of the row. Hover or Tab to a row.
export const SpanTooltip: Story = {
	render: () => (
		<Gantt
			ariaLabel="Stages with details"
			ticks={ticks}
			formatValue={seconds}
			tooltipKey="detail"
			data={[
				{ row: 'Build', start: 0, end: 35, detail: 'Cache miss: 3 packages rebuilt' },
				{ row: 'Test', start: 35, end: 60, detail: 'First attempt' },
				{ row: 'Test', start: 60, end: 80, detail: 'Retry after a flaky test' },
			]}
		/>
	),
};

// now: a thin line named "Now" on the axis, drawn only inside [min, max].
export const NowAnchor: Story = { render: () => <Gantt data={stages} ticks={ticks} formatValue={seconds} ariaLabel="Run in progress" max={120} now={85} /> };

const many: GanttData = Array.from({ length: 12 }, (_, i) => ({ row: `Task ${i + 1}`, start: i * 6, end: i * 6 + 20 }));

// maxRows: the rows past the cap hide behind "Show N more" (aria-expanded), "Show fewer" once open; the count is announced.
export const RowCap: Story = { render: () => <Gantt data={many} ticks={ticks} formatValue={seconds} maxRows={5} ariaLabel="Many tasks" /> };

export const AllTogether: Story = {
	render: () => (
		<Gantt
			ariaLabel="Subagent timeline"
			ticks={ticks}
			formatValue={seconds}
			max={120}
			now={70}
			maxRows={3}
			statusKey="icon"
			statusLabelKey="state"
			tooltipKey="detail"
			defaultSelected="Implementer"
			onSelect={() => undefined}
			data={[
				{ row: 'Planner', start: 0, end: 30, icon: 'check', state: 'Done', detail: 'Plan written' },
				{ row: 'Implementer', start: 30, end: 75, icon: 'play', state: 'Running', detail: '12 files changed so far' },
				{ row: 'Reviewer', start: 60, end: 90, icon: 'x', state: 'Failed', tone: 'danger', detail: 'Two blocking comments' },
				{ row: 'Docs', start: 70, end: 100, icon: 'check', state: 'Done' },
			]}
		/>
	),
};

export const Loading: Story = { render: () => <Gantt data={undefined} /> };
export const Empty: Story = { render: () => <Gantt data={[]} emptyMessage="No stage to show." /> };
