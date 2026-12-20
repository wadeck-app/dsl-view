import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';

import { FieldKeyValueList } from './FieldKeyValueList.js';
import type { KeyValueRow } from './FieldKeyValueList.js';

const meta: Meta<typeof FieldKeyValueList> = {
	title: 'Form/FieldKeyValueList',
	component: FieldKeyValueList,
	parameters: { layout: 'centered' },
};
export default meta;
type Story = StoryObj<typeof FieldKeyValueList>;

function Controlled(args: React.ComponentProps<typeof FieldKeyValueList>) {
	const [rows, setRows] = useState<KeyValueRow[]>(args.rows);
	return (
		<div style={{ width: 460 }}>
			<FieldKeyValueList {...args} rows={rows} onChange={setRows} />
		</div>
	);
}

const base = {
	label: 'Environment',
	description: 'Variables passed to the job.',
	keyLabel: 'Name',
	valueLabel: 'Value',
	keyPlaceholder: 'NAME',
	valuePlaceholder: 'value',
	addLabel: 'Add variable',
	removeLabel: (n: number) => `Remove variable ${n}`,
	onChange: () => {},
};

export const Empty: Story = { render: args => <Controlled {...args} />, args: { ...base, rows: [] } };

export const WithRows: Story = {
	render: args => <Controlled {...args} />,
	args: { ...base, rows: [{ key: 'REGION', value: 'eu-west-1' }, { key: 'LOG_LEVEL', value: 'debug' }] },
};

export const NumberKeys: Story = {
	render: args => <Controlled {...args} />,
	args: { ...base, label: 'Ports', keyType: 'number', keyPlaceholder: '8080', rows: [{ key: '8080', value: 'http' }] },
};

export const Locked: Story = {
	render: args => <Controlled {...args} />,
	args: { ...base, disabled: true, rows: [{ key: 'REGION', value: 'eu-west-1' }] },
};
