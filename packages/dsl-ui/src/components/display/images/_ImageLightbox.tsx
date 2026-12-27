import * as RadixDialog from '@radix-ui/react-dialog';
import { ModalBackdrop } from '@dsl-ui/components/overlay/ModalBackdrop.js';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import React, { useEffect } from 'react';

import { Button } from '@dsl-ui/components/controls/buttons/_Button.js';
import { useOpenerFocus } from '@dsl-ui/components/overlay/useOpenerFocus.js';

export interface LightboxImage {
	src: string;
	alt: string;
	/** The file name with its extension: the caption when set, so the alt text never stands in for it. */
	name?: string;
}

export interface ImageLightboxProps {
	items: readonly LightboxImage[];
	/** The image shown, or `null` while the lightbox is closed. */
	index: number | null;
	onIndexChange: (index: number | null) => void;
}

const CONTENT_CLASS = 'relative flex max-h-full max-w-full flex-col items-center gap-2 focus:outline-none';

/**
 * The enlarged view of one image of a list: a modal that fits the image in the viewport (90vw x 90vh, never cropped), with previous and
 * next buttons (also the arrow keys) when the list has several, a counter and a close button. Escape and a click on the backdrop close it.
 */
export function ImageLightbox({ items, index, onIndexChange }: ImageLightboxProps) {
	const isOpen = index !== null && items[index] !== undefined;
	const restoreOpenerFocus = useOpenerFocus(isOpen);
	const last = items.length - 1;

	useEffect(() => {
		if (!isOpen || index === null || items.length < 2) {
			return;
		}
		const onKey = (event: KeyboardEvent): void => {
			if (event.key === 'ArrowLeft') {
				onIndexChange(index === 0 ? last : index - 1);
			}
			if (event.key === 'ArrowRight') {
				onIndexChange(index === last ? 0 : index + 1);
			}
		};
		document.addEventListener('keydown', onKey);
		return () => document.removeEventListener('keydown', onKey);
	}, [isOpen, index, items.length, last, onIndexChange]);

	if (!isOpen || index === null) {
		return null;
	}
	const current = items[index];
	const several = items.length > 1;
	const counter = `${index + 1} / ${items.length}`;
	// The name is the caption when there is one; the counter joins it when the list has several images.
	const caption = current.name !== undefined ? (several ? `${current.name} \u00b7 ${counter}` : current.name) : several ? counter : current.alt;
	return (
		<RadixDialog.Root open onOpenChange={next => { if (!next) onIndexChange(null); }}>
			<RadixDialog.Portal>
				<ModalBackdrop className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" data-testid="image-lightbox-backdrop">
					<RadixDialog.Content
						aria-describedby={undefined}
						className={CONTENT_CLASS}
						onCloseAutoFocus={event => {
							event.preventDefault();
							restoreOpenerFocus();
						}}
						onClick={event => event.stopPropagation()}
					>
						<RadixDialog.Title className="sr-only">{current.alt}</RadixDialog.Title>
						<img src={current.src} alt={current.alt} className="max-h-[90vh] max-w-[90vw] rounded object-contain" />
						<div className="flex items-center gap-2 rounded bg-surface px-2 py-1 text-sm text-content">
							{several && (
								<Button type="button" variant="ghost" size="icon-sm" aria-label="Previous image" onClick={() => onIndexChange(index === 0 ? last : index - 1)}>
									<ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
								</Button>
							)}
							<span>{caption}</span>
							{several && (
								<Button type="button" variant="ghost" size="icon-sm" aria-label="Next image" onClick={() => onIndexChange(index === last ? 0 : index + 1)}>
									<ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
								</Button>
							)}
							<Button type="button" variant="ghost" size="icon-sm" aria-label="Close image" onClick={() => onIndexChange(null)}>
								<X className="h-3.5 w-3.5" aria-hidden="true" />
							</Button>
						</div>
					</RadixDialog.Content>
				</ModalBackdrop>
			</RadixDialog.Portal>
		</RadixDialog.Root>
	);
}
