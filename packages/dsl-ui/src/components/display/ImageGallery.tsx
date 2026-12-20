import React, { useState } from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/devDiagnostics.js';
import { ImageThumbnail } from './_ImageThumbnail.js';
import { ImageLightbox } from './_ImageLightbox.js';

export interface ImageGalleryItem {
	src: string;
	/** What the image shows. A file name is accepted. */
	alt: string;
}

export interface ImageGalleryProps {
	/** Names the gallery for a screen reader ("Attachments"). Required. */
	label: string;
	/** The images, in order. An empty list draws nothing. */
	items: ImageGalleryItem[];
	/** Height of every thumbnail in px (they crop to fill their box). @default 96 */
	thumbnailHeight?: number;
}

const DEFAULT_THUMBNAIL_HEIGHT = 96;

/**
 * A wrapping row of thumbnails; a click enlarges one in a modal with previous / next (buttons and arrow keys). A thumbnail that fails to
 * load shows its text alternative instead.
 * @registryCategory atomic
 * @registryTags image gallery pictures attachments lightbox
 */
export function ImageGallery({ label, items, thumbnailHeight = DEFAULT_THUMBNAIL_HEIGHT }: ImageGalleryProps) {
	const [open, setOpen] = useState<number | null>(null);
	if (!label) {
		reportAuthoringMistake('ImageGallery: `label` is empty, so the gallery has no name for a screen reader.');
	}
	if (!Array.isArray(items)) {
		reportAuthoringMistake(`ImageGallery "${label}": \`items\` must be an array of { src, alt }, got ${items === null ? 'null' : typeof items}. Showing nothing.`);
		return null;
	}
	const valid = items.filter((item, i) => {
		const ok = item !== null && typeof item === 'object' && typeof item.src === 'string' && item.src !== '' && typeof item.alt === 'string' && item.alt !== '';
		if (!ok) {
			reportAuthoringMistake(`ImageGallery "${label}": item ${i} needs a non-empty \`src\` and \`alt\`, got ${JSON.stringify(item)}. It is skipped.`);
		}
		return ok;
	});
	if (valid.length === 0) {
		return null;
	}
	return (
		<>
			<ul aria-label={label} className="m-0 flex list-none flex-wrap gap-2 p-0">
				{valid.map((item, i) => (
					<li key={`${i}:${item.src}`}>
						<ImageThumbnail src={item.src} alt={item.alt} height={thumbnailHeight} onOpen={() => setOpen(i)} />
					</li>
				))}
			</ul>
			<ImageLightbox items={valid} index={open} onIndexChange={setOpen} />
		</>
	);
}
