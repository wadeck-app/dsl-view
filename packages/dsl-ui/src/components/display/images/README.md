# display/images

Image, gallery with lightbox, avatar and initials.

- `Avatar.tsx`: round image (`src`, `alt`) with `fallback` text.
- `Image.tsx`: image (`src`, required `alt`) with failed-load fallback.
- `ImageGallery.tsx`: thumbnails opening an enlarged dialog.
- `InitialsTile.tsx`: square tile with the initials of a name.
- `_ImageFailed.tsx`: private: failed-load fallback of `Image`.
- `_ImageLightbox.tsx`: private: enlarged dialog of `ImageGallery`.
- `_ImageThumbnail.tsx`: private: thumbnail of `ImageGallery`.
- `initials.ts`: initials of a name.

Tests and stories sit next to the component (`X.test.tsx`, `X.stories.tsx`).
