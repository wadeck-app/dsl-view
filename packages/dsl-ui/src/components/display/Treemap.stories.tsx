import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';

import { Treemap, type TreemapData } from './Treemap.js';

const meta: Meta<typeof Treemap> = {
	title: 'Display/Treemap',
	component: Treemap,
	parameters: { layout: 'padded' },
};
export default meta;
type Story = StoryObj<typeof Treemap>;

const data: TreemapData = [
	{ label: 'Images', value: 5200, color: 'var(--color-hue-blue-text)' },
	{ label: 'Documents', value: 1800, color: 'var(--color-hue-green-text)' },
	{ label: 'Audio', value: 900 },
	{ label: 'Video', value: 3100 },
	{ label: 'Archives', value: 260 },
	{ label: 'Other', value: 40 },
];

// The drawing follows the width of its box. Hover a box for its name, value and share; without onRowClick a screen reader reads the same texts as a list.
export const Default: Story = { render: () => <Treemap data={data} formatValue={n => `${n} MB`} ariaLabel="Disk usage by kind" /> };

function SelectableDemo() {
	const [label, setLabel] = useState<string | null>('Video');
	return (
		<div>
			<Treemap data={data} selected={label} onRowClick={row => setLabel(String(row.label))} formatValue={n => `${n} MB`} />
			<p className="mt-2 text-sm text-muted">Selected: {label ?? 'none'}</p>
		</div>
	);
}

export const Selectable: Story = { render: () => <SelectableDemo /> };

export const CustomKeys: Story = {
	render: () => (
		<Treemap
			data={[
				{ name: 'North', size: 40 },
				{ name: 'South', size: 25 },
				{ name: 'East', size: 10 },
			]}
			labelKey="name"
			valueKey="size"
		/>
	),
};
export const LinearWeight: Story = { render: () => <Treemap data={data} weight={n => n} /> };
export const Loading: Story = { render: () => <Treemap data={undefined} /> };
export const Empty: Story = { render: () => <Treemap data={[]} emptyMessage="No item to show." /> };
