import type { Meta, StoryObj } from '@storybook/react';

import { DataTable } from './DataTable.js';

type Row = { id: string; name: string; status: string; open: boolean };
const ROWS: Row[] = [
	{ id: '1', name: 'Request 1', status: 'Pending', open: true },
	{ id: '2', name: 'Request 2', status: 'Pending', open: true },
	{ id: '3', name: 'Request 3', status: 'Approved', open: false },
	{ id: '4', name: 'Request 4', status: 'Pending', open: true },
	{ id: '5', name: 'Request 5', status: 'Pending', open: true },
	{ id: '6', name: 'Request 6', status: 'Refused', open: false },
	{ id: '7', name: 'Request 7', status: 'Pending', open: true },
];
const COLUMNS = [
	{ key: 'name', label: 'Name', sortable: true, render: (row: Row) => row.name },
	{ key: 'status', label: 'Status', render: (row: Row) => row.status },
];

const meta: Meta<typeof DataTable<Row>> = {
	title: 'Table/DataTable range selection',
	component: DataTable<Row>,
	parameters: { layout: 'padded' },
};
export default meta;
type Story = StoryObj<typeof DataTable<Row>>;

// Click a checkbox, then shift + click (or shift + space) another: every row between them takes the state of the second. Ctrl / cmd + click toggles one row.
export const EveryRowSelectable: Story = {
	args: { rows: ROWS, columns: COLUMNS, selectable: true, ariaLabel: 'Requests' },
};

// Handled requests have a disabled checkbox with a tooltip, are skipped by the header checkbox and by a range.
export const OnlyOpenRowsSelectable: Story = {
	args: { rows: ROWS, columns: COLUMNS, selectable: true, selectableCondition: 'open', notSelectableReason: 'Already handled', ariaLabel: 'Requests' },
};
