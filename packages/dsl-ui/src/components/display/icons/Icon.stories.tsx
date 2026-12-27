import type { Meta, StoryObj } from '@storybook/react';

import { Icon } from './Icon.js';

const meta: Meta<typeof Icon> = {
	title: 'Display/Icon',
	component: Icon,
	parameters: { layout: 'centered' },
};
export default meta;
type Story = StoryObj<typeof Icon>;

export const Decorative: Story = {
	args: { name: 'check' },
};

// With a label the icon is an image for a screen reader.
export const Labelled: Story = {
	args: { name: 'check', label: 'Done' },
};

// The three sizes in the colour of the text around them: the icon follows `currentColor`.
export const SizesAndColours: Story = {
	render: () => (
		<div className="flex flex-col gap-2 rounded border border-border p-3 text-sm">
			<span className="flex items-center gap-2 text-content"><Icon name="info" size="xs" /> xs in the content colour</span>
			<span className="flex items-center gap-2 text-muted"><Icon name="info" size="sm" /> sm in the muted colour</span>
			<span className="flex items-center gap-2 text-danger"><Icon name="info" size="md" /> md in the danger colour</span>
		</div>
	),
};
