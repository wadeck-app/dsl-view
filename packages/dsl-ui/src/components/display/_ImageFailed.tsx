import React from 'react';

const FAILED_CLASS = 'inline-flex max-w-full items-center justify-center rounded border border-border bg-surface px-2 text-xs text-muted';

/** The box shown when an image cannot be loaded: its text alternative, so the page does not show a broken icon and nothing else. */
export function ImageFailed({ alt, height }: { alt: string; height?: number }) {
	return (
		<span
			role="img"
			aria-label={alt}
			style={height === undefined ? undefined : { height }}
			className={FAILED_CLASS}
		>
			{alt}
		</span>
	);
}
