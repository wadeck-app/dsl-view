import type { Meta, StoryObj } from '@storybook/react';
import React from 'react';

import { DataTable } from './DataTable.js';

type Row = { id: string; machine: string; command: string };
const ROWS: Row[] = [
	{ id: '1', machine: 'build-01', command: 'npm publish' },
	{ id: '2', machine: 'build-02', command: 'git push --force' },
	{ id: '3', machine: 'gpu-01', command: 'docker run --gpus all' },
];
const COLUMNS = [
	{ key: 'machine', label: 'Machine', render: (row: Row) => row.machine },
	{ key: 'command', label: 'Command', mono: true, render: (row: Row) => row.command },
];

const meta: Meta<typeof DataTable<Row>> = {
	title: 'Table/DataTable batch bar',
	component: DataTable<Row>,
	parameters: { layout: 'padded' },
};
export default meta;
type Story = StoryObj<typeof DataTable<Row>>;

// The bar is neutral (surface fill and border); the only accent is the variant of an action. Select rows to see it.
export const Neutral: Story = {
	args: {
		rows: ROWS,
		columns: COLUMNS,
		selectable: true,
		batchActionsPosition: 'bottom',
		batchActions: [
			{ label: 'Allow', action: 'allow', variant: 'primary' },
			{ label: 'Deny', action: 'deny', variant: 'danger-outline' },
		],
		onBatchAction: (action, rows, info) => console.log(action, rows.length, info),
	},
};

// A choice made in the bar: direct options, then a "More..." menu. The handler gets `info.optionId`.
export const WithOptions: Story = {
	args: {
		...Neutral.args,
		batchActions: [
			{
				label: 'Allow',
				action: 'allow',
				variant: 'primary',
				options: [
					{ id: 'once', label: 'Once' },
					{ id: '15m', label: '15 min' },
					{ id: '1d', label: '1 day' },
					{ id: 'forever', label: 'Permanent' },
				],
				moreOptions: [
					{ id: '1h', label: '1 hour' },
					{ id: '7d', label: '7 days' },
					{ id: '30d', label: '30 days' },
				],
			},
			{ label: 'Deny', action: 'deny', variant: 'danger-outline' },
		],
	},
};
