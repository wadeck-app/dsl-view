import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { Gantt, type GanttData } from './Gantt.js';

const meta: Meta<typeof Gantt> = {
    title: 'Display/Gantt',
    component: Gantt,
    parameters: { layout: 'padded' },
};
export default meta;
type Story = StoryObj<typeof Gantt>;

const ticks = [0, 30, 60, 90].map((v) => ({ value: v, label: `${v} s` }));

const stages: GanttData = [
    { row: 'Build', start: 0, end: 35, endText: '35 s', title: 'Build: 35 s' },
    { row: 'Test', start: 35, end: 80, endText: '45 s', color: 'var(--color-success)', title: 'Test: 45 s' },
    { row: 'Package', start: 80, end: 90, endText: '10 s' },
];

export const Default: Story = { render: () => <Gantt data={stages} ticks={ticks} ariaLabel="Stages of a run" /> };

export const WithReferenceAndFailure: Story = {
    render: () => (
        <Gantt
            ariaLabel="Latest run against the reference"
            ticks={ticks}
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
    render: () => <Gantt data={[{ task: 'Draft', from: 0, to: 4 }, { task: 'Review', from: 4, to: 6 }]} rowKey="task" startKey="from" endKey="to" ticks={[{ value: 0, label: 'Day 0' }, { value: 6, label: 'Day 6' }]} />,
};

export const Loading: Story = { render: () => <Gantt data={undefined} /> };
export const Empty: Story = { render: () => <Gantt data={[]} emptyMessage="No stage to show." /> };
