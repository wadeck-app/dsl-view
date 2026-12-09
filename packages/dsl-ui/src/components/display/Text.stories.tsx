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

// A sentence mixing plain words and monospace names: the children are inline Texts that follow `text`.
export const InlineComposition: Story = {
	render: () => (
		<Text text="Run ">
			<Text text="npm test" mono />
			<Text text=" in " />
			<Text text="packages/dsl-ui" mono />
			<Text text=" first." />
		</Text>
	),
};

// The whole composed run is cut; the tooltip is its plain text.
export const InlineCompositionTruncated: Story = {
	render: () => (
		<div className="w-48 rounded border border-border p-2">
			<Text truncate text="Run ">
				<Text text="npm test" mono />
				<Text text=" in the package folder before pushing." />
			</Text>
		</div>
	),
};

// The smallest steps, for table cells: 4xs 96px, 3xs 128px, 2xs 160px.
export const SmallMaxWidths: Story = {
	render: () => (
		<div className="flex flex-col gap-1 rounded border border-border p-2">
			<Text truncate maxWidth="4xs" mono text="4xs-0123456789abcdef0123456789" />
			<Text truncate maxWidth="3xs" mono text="3xs-0123456789abcdef0123456789abcdef" />
			<Text truncate maxWidth="2xs" mono text="2xs-0123456789abcdef0123456789abcdef0123456789" />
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

// Every size step and weight on one line each: inherit, xs, sm, base, lg.
export const SizesAndWeights: Story = {
	render: () => (
		<div className="flex flex-col gap-1 rounded border border-border p-2">
			<Text text="xs regular" size="xs" />
			<Text text="sm medium" size="sm" weight="medium" />
			<Text text="base semibold" size="base" weight="semibold" />
			<Text text="lg bold" size="lg" weight="bold" />
		</div>
	),
};

// A command as the largest text of its block: it breaks anywhere, so a long path never pushes the box open.
export const CommandLine: Story = {
	render: () => (
		<div className="w-64 rounded border border-border p-2">
			<Text mono size="lg" weight="bold" wrap="anywhere" text="docker run --rm -v /srv/data/very/long/path/to/a/volume:/data registry.example.com/image:1.2.3" />
		</div>
	),
};

// The three break rules in the same narrow box: words (a long word breaks at the edge), anywhere, never (one line, overflows).
export const WrapRules: Story = {
	render: () => (
		<div className="flex w-48 flex-col gap-2 rounded border border-border p-2">
			<Text wrap="words" text="words: an-extremely-long-identifier-without-a-space and more" />
			<Text wrap="anywhere" text="anywhere: an-extremely-long-identifier-without-a-space and more" />
			<div className="overflow-hidden">
				<Text wrap="never" text="never: stays on one line whatever the width" />
			</div>
		</div>
	),
};
