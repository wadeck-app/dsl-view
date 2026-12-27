import { fireEvent, render, screen } from '@testing-library/react';
import React, { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { UrlParamContext } from '@dsl-ui/context/UrlParamContext.js';
import type { UrlParamService } from '@dsl-ui/context/UrlParamContext.js';
import { ImageGallery } from './ImageGallery.js';

afterEach(() => vi.restoreAllMocks());

const ITEMS = [
	{ src: '/1.png', alt: 'First', name: 'one.png' },
	{ src: '/2.png', alt: 'Second', name: 'two.jpg' },
	{ src: '/3.png', alt: 'Third' },
];

// A URL service that re-renders its children when a param changes, like the router-backed one, and records every write.
function Host({ initial, children, writes }: { initial: Record<string, string>; children: React.ReactNode; writes: Array<{ key: string; value: string | null; replace: boolean | undefined }> }) {
	const [params, setParams] = useState(initial);
	const service: UrlParamService = {
		get: key => params[key] ?? null,
		set: (key, value, opts) => {
			writes.push({ key, value, replace: opts?.replace });
			setParams(prev => {
				const next = { ...prev };
				if (value === null) {
					delete next[key];
				} else {
					next[key] = value;
				}
				return next;
			});
		},
	};
	return <UrlParamContext.Provider value={service}>{children}</UrlParamContext.Provider>;
}

describe('ImageGallery urlParam', () => {
	it('opening writes the 1-based position as a NEW history entry (Back closes it)', () => {
		const writes: Array<{ key: string; value: string | null; replace: boolean | undefined }> = [];
		render(
			<Host initial={{}} writes={writes}>
				<ImageGallery label="Attachments" items={ITEMS} urlParam="image" />
			</Host>,
		);
		fireEvent.click(screen.getByRole('button', { name: 'Enlarge Second' }));
		expect(writes).toEqual([{ key: 'image', value: '2', replace: false }]);
		expect(screen.getByRole('dialog', { name: 'Second' })).toBeInTheDocument();
	});

	it('a reload (the param already in the URL) reopens the image', () => {
		render(
			<Host initial={{ image: '3' }} writes={[]}>
				<ImageGallery label="Attachments" items={ITEMS} urlParam="image" />
			</Host>,
		);
		expect(screen.getByRole('dialog', { name: 'Third' })).toBeInTheDocument();
	});

	it('next / previous replace the entry, and closing removes the param (also a replace)', () => {
		const writes: Array<{ key: string; value: string | null; replace: boolean | undefined }> = [];
		render(
			<Host initial={{ image: '1' }} writes={writes}>
				<ImageGallery label="Attachments" items={ITEMS} urlParam="image" />
			</Host>,
		);
		fireEvent.click(screen.getByRole('button', { name: 'Next image' }));
		fireEvent.click(screen.getByRole('button', { name: 'Close image' }));
		expect(writes).toEqual([
			{ key: 'image', value: '2', replace: true },
			{ key: 'image', value: null, replace: true },
		]);
		expect(screen.queryByRole('dialog')).toBeNull();
	});

	it('the param going away (the Back button) closes the lightbox', () => {
		const service = { value: '2' as string | null };
		const make = (): UrlParamService => ({ get: () => service.value, set: () => undefined });
		const { rerender } = render(
			<UrlParamContext.Provider value={make()}>
				<ImageGallery label="Attachments" items={ITEMS} urlParam="image" />
			</UrlParamContext.Provider>,
		);
		expect(screen.getByRole('dialog')).toBeInTheDocument();
		service.value = null;
		rerender(
			<UrlParamContext.Provider value={make()}>
				<ImageGallery label="Attachments" items={ITEMS} urlParam="image" />
			</UrlParamContext.Provider>,
		);
		expect(screen.queryByRole('dialog')).toBeNull();
	});

	it('a value that is not a position of a shown image is said and leaves the gallery closed', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(
			<Host initial={{ image: '9' }} writes={[]}>
				<ImageGallery label="Attachments" items={ITEMS} urlParam="image" />
			</Host>,
		);
		expect(screen.queryByRole('dialog')).toBeNull();
		expect(warn.mock.calls.map(c => String(c[0])).join('\n')).toMatch(/URL parameter "image" is "9", expected a whole number from 1 to 3/);
	});

	it('urlParam without the host URL service fails loudly, naming the fix', () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		expect(() => render(<ImageGallery label="Attachments" items={ITEMS} urlParam="image" />)).toThrow(/needs the host's URL service \(UrlParamContext\)/);
	});

	it('without urlParam nothing is written to the URL', () => {
		const writes: Array<{ key: string; value: string | null; replace: boolean | undefined }> = [];
		render(
			<Host initial={{}} writes={writes}>
				<ImageGallery label="Attachments" items={ITEMS} />
			</Host>,
		);
		fireEvent.click(screen.getByRole('button', { name: 'Enlarge First' }));
		expect(screen.getByRole('dialog')).toBeInTheDocument();
		expect(writes).toEqual([]);
	});
});

describe('ImageGallery name caption', () => {
	it('shows the name as the caption, with the counter, and keeps the alt for the image and the title', () => {
		render(<ImageGallery label="Attachments" items={ITEMS} />);
		fireEvent.click(screen.getByRole('button', { name: 'Enlarge Second' }));
		const dialog = screen.getByRole('dialog', { name: 'Second' });
		expect(dialog).toHaveTextContent('two.jpg \u00b7 2 / 3');
		expect(dialog.querySelector('img')).toHaveAttribute('alt', 'Second');
	});

	it('an item without a name keeps the counter alone', () => {
		render(<ImageGallery label="Attachments" items={ITEMS} />);
		fireEvent.click(screen.getByRole('button', { name: 'Enlarge Third' }));
		const dialog = screen.getByRole('dialog', { name: 'Third' });
		expect(dialog).toHaveTextContent('3 / 3');
		expect(dialog).not.toHaveTextContent('\u00b7');
	});

	it('a single image shows its name, else its alt', () => {
		const { unmount } = render(<ImageGallery label="Attachments" items={[ITEMS[0]!]} />);
		fireEvent.click(screen.getByRole('button', { name: 'Enlarge First' }));
		expect(screen.getByRole('dialog')).toHaveTextContent('one.png');
		unmount();
		render(<ImageGallery label="Attachments" items={[ITEMS[2]!]} />);
		fireEvent.click(screen.getByRole('button', { name: 'Enlarge Third' }));
		expect(screen.getByRole('dialog')).toHaveTextContent('Third');
	});

	it('an empty or non-string name is reported and ignored', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(<ImageGallery label="Attachments" items={[{ src: '/1.png', alt: 'First', name: '' }, { src: '/2.png', alt: 'Second' }]} />);
		fireEvent.click(screen.getByRole('button', { name: 'Enlarge First' }));
		expect(screen.getByRole('dialog')).toHaveTextContent('1 / 2');
		expect(warn.mock.calls.map(c => String(c[0])).join('\n')).toMatch(/item 0 has a `name` that is not a non-empty string/);
	});
});

describe('ImageGallery urlParam, odd value', () => {
	it('an empty urlParam is reported and the gallery works with local state', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(<ImageGallery label="Attachments" items={ITEMS} urlParam="" />);
		fireEvent.click(screen.getByRole('button', { name: 'Enlarge First' }));
		expect(screen.getByRole('dialog')).toBeInTheDocument();
		expect(warn.mock.calls.map(c => String(c[0])).join('\n')).toMatch(/`urlParam` must be a non-empty URL parameter name, got ""/);
	});
});
