import type { Meta, StoryObj } from '@storybook/react';
import { ThemeScope } from '../scopes/ThemeScope.js';
import { VerticalStack } from './VerticalStack.js';

const meta: Meta<typeof VerticalStack> = {
	title: 'Layout/VerticalStack',
	component: VerticalStack,
	parameters: { layout: 'centered' },
	decorators: [
		Story => (
			<ThemeScope theme="light" surface="page" className="w-[24rem] p-6">
				<Story />
			</ThemeScope>
		),
	],
};
export default meta;
type Story = StoryObj<typeof VerticalStack>;

export const Column: Story = {
	args: {
		children: [<p key="a" className="text-sm text-content">First</p>, <p key="b" className="text-sm text-content">Second</p>],
	},
};

// A list: `as: ul` with `li` children. The stack does not wrap the children for you.
export const AsList: Story = {
	args: {
		as: 'ul',
		ariaLabel: 'Steps',
		gap: 'gap-1',
		children: [<li key="a" className="text-sm text-content">Plan</li>, <li key="b" className="text-sm text-content">Build</li>],
	},
};

// A landmark: a `nav` needs a name, so several navigations on a page can be told apart.
export const NamedNav: Story = {
	args: {
		as: 'nav',
		ariaLabel: 'Sections',
		gap: 'gap-2',
		children: [<a key="a" href="#one" className="text-sm text-primary">One</a>, <a key="b" href="#two" className="text-sm text-primary">Two</a>],
	},
};
