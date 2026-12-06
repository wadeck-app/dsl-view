import type { Meta, StoryObj } from '@storybook/react';

import { TopRibbon } from './TopRibbon.js';

const meta: Meta<typeof TopRibbon> = {
	title: 'Display/TopRibbon',
	component: TopRibbon,
	parameters: { layout: 'centered' },
};
export default meta;
type Story = StoryObj<typeof TopRibbon>;

// The container is `relative` and leaves 16px (pt-4) free: the first row starts right under the ribbon.
function Card({ children }: { children: React.ReactNode }) {
	return <div className="relative w-64 rounded border border-border bg-surface px-3 pb-3 pt-4 text-sm text-content">{children}</div>;
}

export const Default: Story = {
	render: () => (
		<Card>
			<TopRibbon label="Cron" icon="rocket" variant="info" />
			<p>Nightly import</p>
		</Card>
	),
};

export const Variants: Story = {
	render: () => (
		<div className="flex flex-wrap gap-6">
			{(['default', 'primary', 'success', 'warning', 'danger', 'info'] as const).map(variant => (
				<Card key={variant}>
					<TopRibbon label={variant} variant={variant} />
					<p>Job card</p>
				</Card>
			))}
		</div>
	),
};
