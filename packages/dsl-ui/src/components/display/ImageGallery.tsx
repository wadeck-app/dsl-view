import React, { useContext, useState } from 'react';

import { UrlParamContext } from '@dsl-ui/context/UrlParamContext.js';
import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { ImageThumbnail } from './_ImageThumbnail.js';
import { ImageLightbox } from './_ImageLightbox.js';

export interface ImageGalleryItem {
	src: string;
	/** What the image shows. Used for the image alt and the dialog title. */
	alt: string;
	/** The file name with its extension, shown as the caption of the enlarged image. Empty or not a string: reported, then ignored. */
	name?: string;
}

export interface ImageGalleryProps {
	/** Names the gallery for a screen reader ("Attachments"). Required. */
	label: string;
	/** The images, in order. An empty list draws nothing. */
	items: ImageGalleryItem[];
	/** Height of every thumbnail in px (they crop to fill their box). @default 96 */
	thumbnailHeight?: number;
	/**
	 * Name of the URL parameter that holds the enlarged image: its 1-based position among the shown images, absent while closed. Opening
	 * adds a history entry, so Back closes it, and a reload or a shared link reopens it. Needs the host's URL service.
	 * Without it the open state is local to the component.
	 */
	urlParam?: string;
}

const DEFAULT_THUMBNAIL_HEIGHT = 96;

/**
 * A wrapping row of thumbnails; a click enlarges one in a modal with previous / next (buttons and arrow keys). A thumbnail that fails to
 * load shows its text alternative instead.
 * @registryCategory atomic
 * @registryTags image gallery pictures attachments lightbox
 */
export function ImageGallery({ label, items, thumbnailHeight = DEFAULT_THUMBNAIL_HEIGHT, urlParam }: ImageGalleryProps) {
	const [localOpen, setLocalOpen] = useState<number | null>(null);
	const urlService = useContext(UrlParamContext);
	const urlKey = typeof urlParam === 'string' && urlParam !== '' ? urlParam : undefined;
	if (urlParam !== undefined && urlKey === undefined) {
		reportAuthoringMistake(`ImageGallery "${label}": \`urlParam\` must be a non-empty URL parameter name, got ${JSON.stringify(urlParam)}. The open image stays local to the component.`);
	}
	if (urlKey !== undefined && urlService === null) {
		throw new Error(`ImageGallery "${label}": \`urlParam\` ("${urlParam}") needs the host's URL service (UrlParamContext); wrap the app in its router provider.`);
	}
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
		if (ok && item.name !== undefined && (typeof item.name !== 'string' || item.name === '')) {
			reportAuthoringMistake(`ImageGallery "${label}": item ${i} has a \`name\` that is not a non-empty string (${JSON.stringify(item.name)}). The name is ignored, the caption falls back to the counter or the alt.`);
		}
		return ok;
	});
	if (valid.length === 0) {
		return null;
	}
	const shown = valid.map(item => (typeof item.name === 'string' && item.name !== '' ? item : { src: item.src, alt: item.alt }));
	// The URL holds the position among the shown images (1-based); anything else is a stale or hand-edited link: said, then closed.
	let urlOpen: number | null = null;
	if (urlKey !== undefined && urlService !== null) {
		const raw = urlService.get(urlKey);
		if (raw !== null) {
			const n = Number(raw);
			if (Number.isInteger(n) && n >= 1 && n <= shown.length) {
				urlOpen = n - 1;
			} else {
				reportAuthoringMistake(`ImageGallery "${label}": URL parameter "${urlParam}" is "${raw}", expected a whole number from 1 to ${shown.length}. The gallery stays closed.`);
			}
		}
	}
	const open = urlKey !== undefined ? urlOpen : localOpen;
	// Opening adds a history entry (Back closes); moving between images and closing replace the current one.
	const setOpen = (next: number | null): void => {
		if (urlKey === undefined || urlService === null) {
			setLocalOpen(next);
			return;
		}
		urlService.set(urlKey, next === null ? null : String(next + 1), { replace: open !== null || next === null });
	};
	return (
		<>
			<ul aria-label={label} className="m-0 flex list-none flex-wrap gap-2 p-0">
				{valid.map((item, i) => (
					<li key={`${i}:${item.src}`}>
						<ImageThumbnail src={item.src} alt={item.alt} height={thumbnailHeight} onOpen={() => setOpen(i)} />
					</li>
				))}
			</ul>
			<ImageLightbox items={shown} index={open} onIndexChange={setOpen} />
		</>
	);
}
