import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';

import { KeyValueList } from './KeyValueList.js';

const meta: Meta<typeof KeyValueList> = {
	title: 'Display/KeyValueList',
	component: KeyValueList,
	decorators: [Story => <div className="w-80"><Story /></div>],
};
export default meta;
type Story = StoryObj<typeof KeyValueList>;

export const Plain: Story = {
	args: {
		ariaLabel: 'Build details',
		items: [
			{ label: 'Name', value: 'build-42' },
			{ label: 'Status', value: 'passed' },
			{ label: 'Attempts', value: 3 },
		],
	},
};

// mono for the id, mono + breakAll for the long hash: it wraps instead of pushing the panel wider.
export const MonoAndBreakAllHash: Story = {
	args: {
		ariaLabel: 'Commit',
		items: [
			{ label: 'Id', value: 'job_01HZX3', mono: true },
			{ label: 'Commit', value: 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678a1b2c3d4e5f60718293a4b5c', mono: true, breakAll: true },
			{ label: 'Branch', value: 'main' },
		],
	},
};

// The label column is as wide as the longest label, and the same for every row.
export const LongLabels: Story = {
	args: {
		ariaLabel: 'Settings',
		items: [
			{ label: 'Maximum number of concurrent retries', value: 5 },
			{ label: 'Owner', value: 'platform-team' },
			{ label: 'Timeout', value: '30 s' },
		],
	},
};
