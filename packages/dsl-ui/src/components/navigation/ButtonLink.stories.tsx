import type { Meta, StoryObj } from '@storybook/react';
import { MemoryRouter } from 'react-router-dom';

import { ButtonLink } from './ButtonLink.js';

const meta: Meta<typeof ButtonLink> = {
	title: 'Navigation/ButtonLink',
	component: ButtonLink,
	parameters: { layout: 'centered' },
	decorators: [Story => <MemoryRouter><Story /></MemoryRouter>],
};
export default meta;
type Story = StoryObj<typeof ButtonLink>;

export const Default: Story = { args: { to: '/logs', label: 'View logs', icon: 'external-link' } };

// The `link` variant sits inside running text and takes its size.
export const InRunningText: Story = {
	render: () => (
		<div className="w-96 space-y-3 text-sm">
			<ul className="list-disc pl-5">
				<li><ButtonLink to="/jobs/job-1" label="job-1" variant="link" />: the cache could not be rebuilt</li>
				<li><ButtonLink to="/jobs/job-2" label="job-2" variant="link" />: the disk is full</li>
			</ul>
			<p className="text-xs">A smaller sentence, with <ButtonLink to="/details" label="its details" variant="link" /> in it.</p>
			<p>Hover-only underline: <ButtonLink to="/details" label="Details" variant="link" underline="hover" />, off: <ButtonLink to="/x" label="Details" variant="link" disabled disabledReason="Not ready" /></p>
		</div>
	),
};
