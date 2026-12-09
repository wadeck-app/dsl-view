import type { Meta, StoryObj } from '@storybook/react';

import { Text } from './Text.js';

const meta: Meta<typeof Text> = {
	title: 'Display/Text',
	component: Text,
	parameters: { layout: 'centered' },
};
export default meta;
type Story = StoryObj<typeof Text>;

export const Plain: Story = {
	args: { text: 'Updated 2 minutes ago', tone: 'muted', size: 'sm' },
};

// Cut in a narrow container: hover or focus the run to read the whole value in the tooltip.
export const Truncated: Story = {
	render: () => (
		<div className="w-48 rounded border border-border p-2">
			<Text truncate mono text="build/output/very/long/path/to/an/artifact-2026-12-09.tar.gz" />
		</div>
	),
};

// Fits: no tooltip is added.
export const ShortFits: Story = {
	render: () => (
		<div className="w-48 rounded border border-border p-2">
			<Text truncate mono text="artifact.tar.gz" />
		</div>
	),
};

// The run may grow up to `maxWidth`, then it is cut.
export const WithMaxWidth: Story = {
	render: () => (
		<div className="w-[40rem] rounded border border-border p-2">
			<Text truncate maxWidth="xs" text="A long description that is wider than the extra small width, so it is cut before the end of the box" />
		</div>
	),
};
