import React, { useState } from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { classFor } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';
import { Button } from '@dsl-ui/components/controls/buttons/_Button.js';
import { ImageFailed } from './_ImageFailed.js';
import { ImageLightbox } from './_ImageLightbox.js';

export interface ImageProps {
	/** URL of the image. A plain URL: the browser loads it, so it cannot carry a header (a route that needs one is served with a cookie or a token in the URL). */
	src: string;
	/** What the image shows, for a screen reader; also shown when the image fails to load. Required: an image with no text alternative is reported. */
	alt: string;
	/** Height in px. Without it the image keeps its own height (at most the width of its parent). */
	height?: number;
	/** `cover` fills the box and crops the edges, `contain` shows the whole image. @default 'contain' */
	fit?: 'cover' | 'contain';
	/** A click opens the image enlarged (fits 90vw x 90vh, never cropped) in a modal; Escape or a click outside closes it. @default false */
	enlargeable?: boolean;
}

const ENLARGE_BUTTON_CLASS = 'max-w-full cursor-zoom-in rounded';

const FIT_CLASSES: Record<NonNullable<ImageProps['fit']>, string> = {
	cover: 'object-cover',
	contain: 'object-contain',
};

/**
 * One image from a URL, lazy loaded, with an optional enlarged view.
 * @registryCategory atomic
 * @registryTags image picture photo attachment
 */
export function Image({ src, alt, height, fit = 'contain', enlargeable = false }: ImageProps) {
	const [failed, setFailed] = useState(false);
	const [open, setOpen] = useState<number | null>(null);
	if (typeof src !== 'string' || src === '') {
		reportAuthoringMistake(`Image: \`src\` is empty or not a string (received ${typeof src}), nothing can be loaded.`);
	}
	if (typeof alt !== 'string' || alt === '') {
		reportAuthoringMistake(`Image "${String(src)}": \`alt\` is empty. Say what the image shows (a file name is better than nothing).`);
	}
	if (failed || typeof src !== 'string' || src === '') {
		return <ImageFailed alt={typeof alt === 'string' ? alt : ''} height={height} />;
	}
	const picture = (
		<img
			src={src}
			alt={alt}
			loading="lazy"
			onError={() => setFailed(true)}
			style={height === undefined ? undefined : { height }}
			className={`max-w-full rounded ${classFor('Image', 'fit', fit, FIT_CLASSES, 'contain')}`}
		/>
	);
	if (!enlargeable) {
		return picture;
	}
	return (
		<>
			<Button type="button" variant="ghost" size="none" aria-label={`Enlarge ${alt}`} onClick={() => setOpen(0)} className={ENLARGE_BUTTON_CLASS}>
				{picture}
			</Button>
			<ImageLightbox items={[{ src, alt }]} index={open} onIndexChange={setOpen} />
		</>
	);
}
