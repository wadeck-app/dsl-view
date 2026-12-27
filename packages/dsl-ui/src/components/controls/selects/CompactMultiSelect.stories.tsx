import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';

import { SearchBar } from '@dsl-ui/components/table/SearchBar.js';
import { CompactMultiSelect } from './CompactMultiSelect.js';
import { CompactSelect } from './CompactSelect.js';

const meta: Meta<typeof CompactMultiSelect> = {
	title: 'Controls/CompactMultiSelect',
	component: CompactMultiSelect,
	parameters: { layout: 'centered' },
};
export default meta;
type Story = StoryObj<typeof CompactMultiSelect>;

const MACHINES = [
	{ value: 'm1', label: 'build-01' },
	{ value: 'm2', label: 'build-02' },
	{ value: 'm3', label: 'gpu-01' },
	{ value: 'm4', label: 'gpu-02' },
];

function Controlled(args: React.ComponentProps<typeof CompactMultiSelect>) {
	const [value, setValue] = useState(args.value);
	return <CompactMultiSelect {...args} value={value} onChange={setValue} />;
}

export const Default: Story = {
	render: args => <Controlled {...args} />,
	args: { value: [], options: MACHINES, ariaLabel: 'Machine', placeholder: 'All machines', onChange: () => undefined },
};

export const TwoChosen: Story = {
	render: args => <Controlled {...args} />,
	args: { ...Default.args, value: ['m1', 'm3'] },
};

export const UnknownValue: Story = {
	render: args => <Controlled {...args} />,
	args: { ...Default.args, value: ['retired'] },
};

// The toolbar scale: sm sits level with SearchBar sm and CompactSelect sm (22px).
export const InAToolbar: Story = {
	render: () => (
		<div className="flex items-center gap-2">
			<SearchBar size="sm" value="" onChange={() => undefined} placeholder="Search requests" />
			<CompactSelect size="sm" ariaLabel="Status" value="all" options={[{ value: 'all', label: 'All statuses' }, { value: 'open', label: 'Open' }]} onChange={() => undefined} />
			<Controlled value={['m2']} options={MACHINES} ariaLabel="Machine" placeholder="All machines" size="sm" onChange={() => undefined} />
		</div>
	),
};
