import type { Meta, StoryObj } from '@storybook/react';
import React from 'react';

import { ActionButton } from './ActionButton.js';
import type { ActionButtonProps } from './ActionButton.js';
import { Button } from './_Button.js';
import { LOADING_STYLES } from './buttonLoading.js';

// Stands for the page's `ctx.onAction`: in a page, `onAction` and `actionPending` come from the GenericPageRunner.
const slowAction = (action: string, params: Record<string, unknown>) =>
	new Promise<void>(resolve => {
		console.log('action', action, params);
		setTimeout(resolve, 1500);
	});

const meta: Meta<typeof ActionButton> = {
	title: 'Controls/ActionButton',
	component: ActionButton,
	parameters: { layout: 'centered' },
	args: { action: 'pushTest', label: 'Push test event', params: { name: 'ping' }, onAction: slowAction },
};
export default meta;
type Story = StoryObj<typeof ActionButton>;

export const Default: Story = {};

export const WithIcon: Story = { args: { icon: 'rocket' } };

export const IconOnly: Story = { args: { icon: 'rocket', iconOnly: true } };

export const Danger: Story = { args: { action: 'giveUp', label: 'Give up all', variant: 'danger-outline', icon: 'archive', params: {} } };

export const Busy: Story = { args: { icon: 'rocket', actionPending: { pushTest: true } } };

export const Disabled: Story = { args: { disabled: true, disabledReason: 'Select an event first' } };

export const NotInAPage: Story = { args: { onAction: undefined } };

// The twelve ways of showing the wait. Click a button: it stands for a request of 2.5 s, driven by a promise exactly as in a TSX page
// (`const [pending, setPending] = useState(false)`; set it before the call and clear it in `finally`).
function PromiseButton({ style, variant }: { style: NonNullable<ActionButtonProps['loadingStyle']>; variant: 'primary' | 'secondary' | 'danger' }) {
	const [pending, setPending] = React.useState(false);
	const run = () => {
		setPending(true);
		void new Promise<void>(resolve => setTimeout(resolve, 2500)).finally(() => setPending(false));
	};
	return (
		<Button variant={variant} loading={pending} loadingStyle={style} onClick={run}>
			{style}
		</Button>
	);
}

export const LoadingStyles: Story = {
	render: () => (
		<div className="flex flex-col gap-3">
			{(['primary', 'secondary', 'danger'] as const).map(variant => (
				<div key={variant} className="flex flex-wrap items-center gap-3">
					{(LOADING_STYLES as readonly NonNullable<ActionButtonProps['loadingStyle']>[]).map(style => (
						<PromiseButton key={style} style={style} variant={variant} />
					))}
				</div>
			))}
		</div>
	),
};
