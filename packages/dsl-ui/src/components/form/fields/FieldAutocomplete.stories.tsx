import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';

import { Button } from '@dsl-ui/components/controls/buttons/_Button.js';
import { Dialog } from '@dsl-ui/components/overlay/Dialog.js';
import { FieldAsyncSelect } from './FieldAsyncSelect.js';
import { FieldAutocomplete } from './FieldAutocomplete.js';
import { FieldMultiSelect } from './FieldMultiSelect.js';
import { FieldTags } from './FieldTags.js';

const meta: Meta<typeof FieldAutocomplete> = {
	title: 'Form/FieldAutocomplete',
	component: FieldAutocomplete,
	parameters: { layout: 'centered' },
};
export default meta;
type Story = StoryObj<typeof FieldAutocomplete>;

const countries = [
	{ value: 'fr', label: 'France' },
	{ value: 'de', label: 'Germany' },
	{ value: 'es', label: 'Spain' },
	{ value: 'it', label: 'Italy' },
	{ value: 'pt', label: 'Portugal' },
	{ value: 'nl', label: 'Netherlands' },
	{ value: 'be', label: 'Belgium' },
	{ value: 'ch', label: 'Switzerland' },
];

function Controlled(args: React.ComponentProps<typeof FieldAutocomplete>) {
	const [value, setValue] = useState(args.value ?? '');
	return <div style={{ width: 320 }}><FieldAutocomplete {...args} value={value} onChange={setValue} /></div>;
}

export const Default: Story = {
	render: args => <Controlled {...args} />,
	args: {
		label: 'Country',
		options: countries,
		placeholder: 'Type to search...',
	},
};

export const WithDescription: Story = {
	render: args => <Controlled {...args} />,
	args: {
		label: 'Country',
		description: 'Start typing to filter countries',
		options: countries,
		placeholder: 'Type to search...',
	},
};

export const Preselected: Story = {
	render: args => <Controlled {...args} />,
	args: {
		label: 'Country',
		options: countries,
		value: 'de',
		placeholder: 'Type to search...',
	},
};

export const Disabled: Story = {
	render: args => <Controlled {...args} />,
	args: {
		label: 'Country',
		options: countries,
		disabled: true,
		placeholder: 'Disabled',
	},
};

// The list opens inside the body of the dialog: it flips above the field or shrinks and scrolls, and never covers the footer (Save / Cancel).
export const InsideADialog: Story = {
	parameters: { layout: 'fullscreen' },
	render: () => {
		const categories = Array.from({ length: 24 }, (_, i) => ({ value: `cat-${i}`, label: `category-${i}: denied (default)` }));
		return (
			<Dialog title="Add a bypass to 8 sessions" open actions={<><Button type="button" variant="secondary">Cancel</Button><Button type="button">Add</Button></>}>
				<p style={{ marginBottom: 8 }}>8 sessions</p>
				<div style={{ display: 'flex', gap: 8, marginBottom: 12 }}><span>git-commit-push</span><span>rm</span><span>kill</span></div>
				<div style={{ minHeight: 220 }}><Controlled label="Add a category" options={categories} value="" onChange={() => {}} placeholder="Type to search the categories" /></div>
			</Dialog>
		);
	},
};

// Every field with a list, in one dialog: none opens by itself on the initial focus, each has its chevron, and none covers Cancel / Add.
function AllListFields() {
	const options = Array.from({ length: 24 }, (_, i) => ({ value: `cat-${i}`, label: `category-${i}: denied (default)` }));
	const [tags, setTags] = useState<string[]>([]);
	const [multi, setMulti] = useState<string[]>([]);
	const [one, setOne] = useState<string | null>(null);
	return (
		<Dialog title="List fields in a dialog" open actions={<><Button type="button" variant="secondary">Cancel</Button><Button type="button">Add</Button></>}>
			<div style={{ display: 'grid', gap: 12, minHeight: 330 }}>
				<FieldTags label="Tags" value={tags} onChange={setTags} suggestions={options.map(o => o.label)} />
				<FieldMultiSelect label="Several" options={options} value={multi} onChange={setMulti} />
				<FieldAsyncSelect label="Async" value={one} onChange={setOne} loadOptions={async () => options} debounceMs={0} />
			</div>
		</Dialog>
	);
}

export const AllListFieldsInADialog: Story = {
	parameters: { layout: 'fullscreen' },
	render: () => <AllListFields />,
};
