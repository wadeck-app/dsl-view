import type { Meta, StoryObj } from '@storybook/react';
import React from 'react';

import { getErrorMessage } from '@dsl-ui/utils/diagnostics/errors.js';
import { Button } from '../controls/_Button.js';
import { ConfirmDialog } from './ConfirmDialog.js';

const meta: Meta<typeof ConfirmDialog> = {
	title: 'Overlay/ConfirmDialog',
	component: ConfirmDialog,
	parameters: { layout: 'centered' },
};
export default meta;
type Story = StoryObj<typeof ConfirmDialog>;

// Stands for the request that follows the confirmation. The first attempt fails after 1.5 s, the next ones succeed: driven by a promise
// exactly as in a TSX page (set `busy` before the call, clear it in `finally`, keep the dialog open on failure, close it on success).
function PromiseConfirm({ confirmVariant }: { confirmVariant: 'danger' | 'primary' }) {
	const [open, setOpen] = React.useState(false);
	const [busy, setBusy] = React.useState(false);
	const [error, setError] = React.useState<string | undefined>();
	const attempts = React.useRef(0);

	const run = () => {
		attempts.current += 1;
		const attempt = attempts.current;
		setError(undefined);
		setBusy(true);
		void new Promise<void>((resolve, reject) => {
			setTimeout(() => (attempt === 1 ? reject(new Error('The server refused: job 12 is locked. Try again.')) : resolve()), 1500);
		})
			.then(() => setOpen(false))
			.catch((e: unknown) => setError(getErrorMessage(e)))
			.finally(() => setBusy(false));
	};

	return (
		<>
			<Button
				variant="secondary"
				onClick={() => {
					attempts.current = 0;
					setError(undefined);
					setOpen(true);
				}}
			>
				Stop the job
			</Button>
			<ConfirmDialog
				open={open}
				onOpenChange={setOpen}
				title="Stop job 12"
				message="The job will stop at the end of the current step."
				confirmLabel="Stop"
				confirmVariant={confirmVariant}
				busy={busy}
				error={error}
				onConfirm={run}
			/>
		</>
	);
}

export const Default: Story = {
	args: { open: true, title: 'Delete entry', message: 'This cannot be undone.', confirmLabel: 'Delete', onOpenChange: () => {}, onConfirm: () => {} },
};

export const Busy: Story = { args: { ...Default.args, busy: true } };

export const WithError: Story = { args: { ...Default.args, error: 'The server refused: job 12 is locked.' } };

export const PrimaryOpensOnConfirm: Story = { args: { ...Default.args, confirmVariant: 'primary', initialFocus: 'confirm' } };

// Click, confirm: the first request fails (the error shows, the dialog stays open), confirm again: it succeeds and the dialog closes.
export const FailsThenSucceeds: Story = { render: () => <PromiseConfirm confirmVariant="danger" /> };

export const FailsThenSucceedsPrimary: Story = { render: () => <PromiseConfirm confirmVariant="primary" /> };
