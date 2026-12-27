import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Image } from './Image.js';
import { ImageGallery } from './ImageGallery.js';

afterEach(() => vi.restoreAllMocks());

describe('Image', () => {
	it('renders a lazy image with its alt and the given height', () => {
		render(<Image src="/a.png" alt="Screenshot" height={96} />);
		const img = screen.getByRole('img', { name: 'Screenshot' });
		expect(img).toHaveAttribute('src', '/a.png');
		expect(img).toHaveAttribute('loading', 'lazy');
		expect(img).toHaveStyle({ height: '96px' });
	});

	it('is not clickable unless enlargeable', () => {
		render(<Image src="/a.png" alt="Screenshot" />);
		expect(screen.queryByRole('button')).toBeNull();
	});

	it('enlargeable opens the lightbox on click and Escape closes it', () => {
		render(<Image src="/a.png" alt="Screenshot" enlargeable />);
		fireEvent.click(screen.getByRole('button', { name: 'Enlarge Screenshot' }));
		expect(screen.getByRole('dialog', { name: 'Screenshot' })).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Next image' })).toBeNull();
		fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
		expect(screen.queryByRole('dialog')).toBeNull();
	});

	it('shows the alt text in a box when the image fails to load', () => {
		render(<Image src="/missing.png" alt="Screenshot" />);
		fireEvent.error(screen.getByRole('img', { name: 'Screenshot' }));
		expect(screen.getByRole('img', { name: 'Screenshot' }).tagName).toBe('SPAN');
		expect(screen.getByText('Screenshot')).toBeInTheDocument();
	});

	it('reports an empty alt and an empty src', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(<Image src="/x-empty-alt.png" alt="" />);
		render(<Image src="" alt="No source" />);
		const text = warn.mock.calls.map(c => String(c[0])).join('\n');
		expect(text).toMatch(/`alt` is empty/);
		expect(text).toMatch(/`src` is empty/);
	});
});

const ITEMS = [
	{ src: '/1.png', alt: 'First' },
	{ src: '/2.png', alt: 'Second' },
	{ src: '/3.png', alt: 'Third' },
];

describe('ImageGallery', () => {
	it('lists one thumbnail per item, 96px high by default', () => {
		render(<ImageGallery label="Attachments" items={ITEMS} />);
		const list = screen.getByRole('list', { name: 'Attachments' });
		expect(list.querySelectorAll('li')).toHaveLength(3);
		expect(screen.getByRole('img', { name: 'Second' })).toHaveStyle({ height: '96px' });
	});

	it('thumbnailHeight changes the height', () => {
		render(<ImageGallery label="Attachments" items={ITEMS} thumbnailHeight={48} />);
		expect(screen.getByRole('img', { name: 'First' })).toHaveStyle({ height: '48px' });
	});

	it('draws nothing for an empty list', () => {
		const { container } = render(<ImageGallery label="Attachments" items={[]} />);
		expect(container).toBeEmptyDOMElement();
	});

	it('a click opens the clicked image with a counter, and next / previous wrap around', () => {
		render(<ImageGallery label="Attachments" items={ITEMS} />);
		fireEvent.click(screen.getByRole('button', { name: 'Enlarge Second' }));
		const dialog = screen.getByRole('dialog', { name: 'Second' });
		expect(dialog).toHaveTextContent('2 / 3');
		fireEvent.click(screen.getByRole('button', { name: 'Next image' }));
		expect(screen.getByRole('dialog', { name: 'Third' })).toHaveTextContent('3 / 3');
		fireEvent.click(screen.getByRole('button', { name: 'Next image' }));
		expect(screen.getByRole('dialog', { name: 'First' })).toHaveTextContent('1 / 3');
		fireEvent.click(screen.getByRole('button', { name: 'Previous image' }));
		expect(screen.getByRole('dialog', { name: 'Third' })).toBeInTheDocument();
	});

	it('the arrow keys move between images', () => {
		render(<ImageGallery label="Attachments" items={ITEMS} />);
		fireEvent.click(screen.getByRole('button', { name: 'Enlarge First' }));
		fireEvent.keyDown(document, { key: 'ArrowRight' });
		expect(screen.getByRole('dialog', { name: 'Second' })).toBeInTheDocument();
		fireEvent.keyDown(document, { key: 'ArrowLeft' });
		expect(screen.getByRole('dialog', { name: 'First' })).toBeInTheDocument();
	});

	it('the close button closes the lightbox', () => {
		render(<ImageGallery label="Attachments" items={ITEMS} />);
		fireEvent.click(screen.getByRole('button', { name: 'Enlarge First' }));
		fireEvent.click(screen.getByRole('button', { name: 'Close image' }));
		expect(screen.queryByRole('dialog')).toBeNull();
	});

	it('a thumbnail that fails to load shows its alt text', () => {
		render(<ImageGallery label="Attachments" items={ITEMS} />);
		fireEvent.error(screen.getByRole('img', { name: 'Second' }));
		expect(screen.queryByRole('button', { name: 'Enlarge Second' })).toBeNull();
		expect(screen.getByRole('img', { name: 'Second' }).tagName).toBe('SPAN');
	});

	it('reports an empty label, bad items, and skips the bad ones', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(<ImageGallery label="" items={[{ src: '/ok.png', alt: 'Ok' }, { src: '', alt: 'No src' }]} />);
		expect(screen.getAllByRole('listitem')).toHaveLength(1);
		const text = warn.mock.calls.map(c => String(c[0])).join('\n');
		expect(text).toMatch(/`label` is empty/);
		expect(text).toMatch(/item 1 needs a non-empty `src` and `alt`/);
	});

	it('reports items that is not an array and shows nothing', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { container } = render(<ImageGallery label="Attachments" items={'x' as unknown as []} />);
		expect(container).toBeEmptyDOMElement();
		expect(warn.mock.calls.map(c => String(c[0])).join('\n')).toMatch(/`items` must be an array/);
	});
});
