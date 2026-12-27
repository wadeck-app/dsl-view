import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';

import { NoticeList, NoticeRow } from './NoticeRow.js';

const meta: Meta<typeof NoticeList> = {
	title: 'Display/NoticeRow',
	component: NoticeList,
	parameters: { layout: 'centered' },
	decorators: [
		StoryComponent => (
			<div className="w-[28rem] rounded border border-border bg-surface">
				<StoryComponent />
			</div>
		),
	],
};
export default meta;

type Story = StoryObj<typeof NoticeList>;

/** The three severities: icon, a 2px left edge in the tone colour and, for a screen reader, the word. */
export const Severities: Story = {
	render: () => (
		<NoticeList ariaLabel="Problems">
			<NoticeRow variant="danger" summary="Cannot write the cache" details="Permission denied." />
			<NoticeRow variant="warning" summary="Disk almost full" details="92% of the volume is used." />
			<NoticeRow variant="info" summary="Update available" details="Version 2.4 is out." />
		</NoticeList>
	),
};

function CommandAndActionDemo() {
	const [dismissed, setDismissed] = useState(false);
	return (
		<NoticeList ariaLabel="Problems">
			{!dismissed && (
				<NoticeRow
					variant="danger"
					summary="Cannot read the configuration"
					details={'The file /home/someone/projects/a/very/long/path/without/any/space/that/keeps/going/config.yaml is not readable.\nCheck its permissions.'}
					command="npm install --global some-package-with-a-long-name --registry https://registry.example.com"
					action={{ label: 'Retry', onRun: () => undefined }}
					onDismiss={() => setDismissed(true)}
				/>
			)}
			<NoticeRow variant="warning" summary="Slow response" details="The last call took 12 s." onDismiss={() => undefined} />
		</NoticeList>
	);
}

/** Long details wrap (a path with no space breaks inside the row) and are selectable; the command is copied, never run; the X removes the row. */
export const CommandAndAction: Story = { render: () => <CommandAndActionDemo /> };
