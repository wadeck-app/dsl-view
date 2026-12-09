import type { Meta, StoryObj } from '@storybook/react';

import { CodeBlock } from './CodeBlock.js';

const LOG = Array.from(
	{ length: 60 },
	(_, index) => `2026-12-09T10:${String(index).padStart(2, '0')}:00Z INFO worker-${index % 4} processed batch ${index + 1} in ${120 + index} ms`
).join('\n');

const LONG_LINE = `curl -X POST https://api.example.com/v1/jobs -H 'Authorization: Bearer <token>' -H 'Content-Type: application/json' -d '{"name":"nightly-export","schedule":"0 2 * * *","retries":3,"notify":["ops@example.com"]}'`;

const meta: Meta<typeof CodeBlock> = {
	title: 'Display/CodeBlock',
	component: CodeBlock,
	parameters: { layout: 'padded' },
	decorators: [Story => <div style={{ maxWidth: 560 }}><Story /></div>],
};
export default meta;
type Story = StoryObj<typeof CodeBlock>;

export const ShortCommand: Story = { args: { text: 'npm run build -- --watch', ariaLabel: 'Build command' } };

export const LongLogWithMaxHeight: Story = { args: { text: LOG, maxHeight: '12rem', ariaLabel: 'Worker log' } };

export const LongLogCutAfterCharacters: Story = { args: { text: LOG, maxChars: 400, ariaLabel: 'Worker log' } };

export const Wrapped: Story = { args: { text: LONG_LINE, wrap: true, ariaLabel: 'Create job request' } };

export const LongLineScrolling: Story = { args: { text: LONG_LINE, ariaLabel: 'Create job request' } };

export const WithoutCopyButton: Story = { args: { text: 'read-only note', copyable: false } };

export const Empty: Story = { args: { text: '' } };
