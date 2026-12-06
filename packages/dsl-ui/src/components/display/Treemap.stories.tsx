import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { Treemap, type TreemapItem } from './Treemap.js';

const meta: Meta<typeof Treemap> = {
    title: 'Display/Treemap',
    component: Treemap,
    parameters: { layout: 'padded' },
};
export default meta;
type Story = StoryObj<typeof Treemap>;

const items: TreemapItem[] = [
    { id: 'img', label: 'Images', value: 5200, color: 'var(--color-hue-blue-text)' },
    { id: 'doc', label: 'Documents', value: 1800, color: 'var(--color-hue-green-text)' },
    { id: 'aud', label: 'Audio', value: 900, color: 'var(--color-hue-purple-text)' },
    { id: 'vid', label: 'Video', value: 3100, color: 'var(--color-hue-red-text)' },
    { id: 'arc', label: 'Archives', value: 260, color: 'var(--color-hue-blue-text)', opacity: 0.6 },
    { id: 'oth', label: 'Other', value: 40 },
];

export const Default: Story = { render: () => <Treemap items={items} formatValue={(n) => `${n} MB`} ariaLabel="Disk usage by kind" /> };

function SelectableDemo() {
    const [id, setId] = useState<string | null>('vid');
    return (
        <div>
            <Treemap items={items} selectedId={id} onSelect={(i) => setId(i.id)} formatValue={(n) => `${n} MB`} />
            <p className="mt-2 text-sm text-muted">Selected: {id ?? 'none'}</p>
        </div>
    );
}

export const Selectable: Story = { render: () => <SelectableDemo /> };

export const LinearWeight: Story = { render: () => <Treemap items={items} weight={(n) => n} /> };
export const Empty: Story = { render: () => <Treemap items={[]} emptyText="No item to show." /> };
