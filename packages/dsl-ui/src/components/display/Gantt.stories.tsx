import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { Gantt, type GanttRow } from './Gantt.js';

const meta: Meta<typeof Gantt> = {
    title: 'Display/Gantt',
    component: Gantt,
    parameters: { layout: 'padded' },
};
export default meta;
type Story = StoryObj<typeof Gantt>;

const ticks = [0, 30, 60, 90].map((v) => ({ value: v, label: `${v} s` }));

const rows: GanttRow[] = [
    { id: 'build', label: 'Build', bars: [{ start: 0, end: 35, endText: '35 s', title: 'Build: 35 s' }] },
    { id: 'test', label: 'Test', bars: [{ start: 35, end: 80, endText: '45 s', fillClass: 'fill-hue-blue-text', title: 'Test: 45 s' }] },
    { id: 'package', label: 'Package', bars: [{ start: 80, end: 90, endText: '10 s' }] },
    { id: 'deploy', label: 'Deploy', bars: [], emptyText: 'not run' },
];

export const Default: Story = { render: () => <Gantt rows={rows} ticks={ticks} ariaLabel="Stages of a run" /> };

export const WithReferenceAndFailure: Story = {
    render: () => (
        <Gantt
            ariaLabel="Latest run against the reference"
            ticks={ticks}
            max={120}
            rows={[
                { id: 'build', label: 'Build', bars: [{ start: 0, end: 40, variant: 'outline' }, { start: 0, end: 35, endText: '35 s' }] },
                { id: 'test', label: 'Test', bars: [{ start: 35, end: 100, variant: 'outline' }, { start: 35, end: 110, tone: 'danger', endText: 'failed' }] },
            ]}
        />
    ),
};

export const Empty: Story = { render: () => <Gantt rows={[]} emptyText="No stage to show." /> };
