import type { Meta, StoryObj } from '@storybook/react';
import React from 'react';

import { Button } from '@dsl-ui/components/controls/buttons/_Button.js';
import { Section } from './Section.js';

const meta: Meta<typeof Section> = {
	title: 'Layout/Section',
	component: Section,
	parameters: { layout: 'padded' },
};
export default meta;
type Story = StoryObj<typeof Section>;

export const Default: Story = {
	args: { title: 'Rules', children: <p className="text-sm text-content">Three rules apply to this environment.</p> },
};

export const WithId: Story = {
	args: { id: 'rules', title: 'Rules', children: <a className="text-sm text-content underline" href="#rules">Link to this section (#rules)</a> },
};

export const WithIcon: Story = {
	args: { title: 'Rules', icon: 'list', children: <p className="text-sm text-content">Icon before the title.</p> },
};

export const WithCount: Story = {
	args: { title: 'Rules', count: 3, children: <p className="text-sm text-content">Read by a screen reader as "Rules, 3".</p> },
};

export const WithActions: Story = {
	args: {
		title: 'Rules',
		icon: 'list',
		count: 3,
		actions: <Button variant="secondary">Add rule</Button>,
		children: <p className="text-sm text-content">Everything together: icon, count and an action at the end of the title row.</p>,
	},
};

// One quiet line under the title; a screen reader reads it as the description of the heading.
export const WithHint: Story = {
	args: {
		title: 'Rules',
		icon: 'list',
		count: 3,
		hint: 'Checked in order; the first match wins.',
		actions: <Button variant="secondary">Add rule</Button>,
		children: <p className="text-sm text-content">Icon and action stay on the title row, the hint sits under the title.</p>,
	},
};

// A section inside another: an h3 in the outline, still a region named by its title.
export const NestedLevel3: Story = {
	render: () => (
		<Section title="Settings">
			<Section title="Rules" level={3} hint="Checked in order.">
				<p className="text-sm text-content">The inner title is an h3.</p>
			</Section>
		</Section>
	),
};
