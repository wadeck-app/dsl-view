import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';

import { Image } from './Image.js';
import { ImageGallery } from './ImageGallery.js';

const meta: Meta<typeof Image> = {
	title: 'Display/Image',
	component: Image,
	parameters: { layout: 'centered' },
};
export default meta;
type Story = StoryObj<typeof Image>;

// Inline SVG pictures: no network in a story.
const picture = (hue: number, text: string): string =>
	`data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="260"><rect width="400" height="260" fill="hsl(${hue} 60% 70%)"/><text x="200" y="140" font-size="36" text-anchor="middle" fill="#222">${text}</text></svg>`)}`;

export const Single: Story = { args: { src: picture(200, 'Screenshot'), alt: 'Screenshot', height: 120 } };

export const Enlargeable: Story = { args: { src: picture(20, 'Click me'), alt: 'Click me', height: 120, enlargeable: true } };

export const Failing: Story = { args: { src: '/does-not-exist.png', alt: 'missing.png', height: 120 } };

export const Gallery: StoryObj<typeof ImageGallery> = {
	render: () => (
		<ImageGallery
			label="Attachments"
			items={[
				{ src: picture(200, 'one.png'), alt: 'one.png' },
				{ src: picture(120, 'two.png'), alt: 'two.png' },
				{ src: picture(300, 'three.png'), alt: 'three.png' },
				{ src: '/does-not-exist.png', alt: 'broken.png' },
			]}
		/>
	),
};
