import type { Meta, StoryObj } from '@storybook/react';
import { HighlightedText } from './HighlightedText.js';

const meta: Meta<typeof HighlightedText> = {
	title: 'Display/HighlightedText',
	component: HighlightedText,
	parameters: { layout: 'centered' },
};
export default meta;
type Story = StoryObj<typeof HighlightedText>;

export const Default: Story = { args: { text: 'The error log shows an Error and another error.', query: 'error' } };
export const CaseSensitive: Story = { args: { text: 'The error log shows an Error and another error.', query: 'error', caseSensitive: true } };
export const ActiveMatch: Story = { args: { text: 'The error log shows an Error and another error.', query: 'error', activeMatch: 1 } };
export const NoQuery: Story = { args: { text: 'Nothing is marked without a query.', query: '  ' } };
export const LiteralQuery: Story = { args: { text: 'A query like a.*( is text, not a pattern.', query: 'a.*(' } };
