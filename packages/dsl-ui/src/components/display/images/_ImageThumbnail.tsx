import React, { useState } from 'react';

import { Button } from '@dsl-ui/components/controls/buttons/_Button.js';
import { ImageFailed } from './_ImageFailed.js';

export interface ThumbnailProps {
	src: string;
	alt: string;
	height: number;
	onOpen: () => void;
}

const THUMBNAIL_BUTTON_CLASS = 'cursor-zoom-in rounded';

/** One clickable thumbnail of a gallery; a failed load shows the alt text instead. */
export function ImageThumbnail({ src, alt, height, onOpen }: ThumbnailProps) {
	const [failed, setFailed] = useState(false);
	if (failed) {
		return <ImageFailed alt={alt} height={height} />;
	}
	return (
		<Button type="button" variant="ghost" size="none" aria-label={`Enlarge ${alt}`} onClick={onOpen} className={THUMBNAIL_BUTTON_CLASS}>
			<img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} style={{ height }} className="rounded object-cover" />
		</Button>
	);
}
