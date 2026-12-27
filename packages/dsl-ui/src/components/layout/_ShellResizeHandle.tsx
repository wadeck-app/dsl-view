import React, { useRef, useState } from 'react';

import { MENU_RESIZE_STEP_REM } from './shellMenuVariants.js';
import { rootFontPx, type ResizableMenuWidth } from './useMenuWidth.js';

const LINE = 'pointer-events-none absolute inset-y-0 right-0 w-0.5 group-hover:bg-primary group-focus-visible:bg-primary';
const HANDLE = 'group absolute inset-y-0 right-0 z-10 w-1.5 cursor-col-resize touch-none select-none focus:outline-none';

/** The key presses of the handle and the value each one gives (rem), or `undefined` for a key it does not handle. */
function nextRemForKey(key: string, rem: number, bounds: { min: number; max: number }): number | undefined {
	if (key === 'ArrowLeft') {
		return rem - MENU_RESIZE_STEP_REM;
	}
	if (key === 'ArrowRight') {
		return rem + MENU_RESIZE_STEP_REM;
	}
	if (key === 'Home') {
		return bounds.min;
	}
	if (key === 'End') {
		return bounds.max;
	}
	return undefined;
}

/**
 * The drag handle on the right edge of the `resizable` menu: a focusable vertical separator (the "window splitter"
 * pattern) with a 6px hit area. The pointer is captured on press, so a drag keeps following it over an iframe or a field.
 * Keys: Left/Right 1rem, Home/End the limits (as they are now: they follow the window). Double-click: back to the default width.
 */
export function ResizeHandle({ resize, label }: { resize: ResizableMenuWidth; label: string }): React.ReactElement {
	// The pointer, where the drag started, the width it started from, and the last width it gave.
	const drag = useRef<{ pointerId: number; startX: number; startRem: number; rem: number } | null>(null);
	const [dragging, setDragging] = useState(false);

	const end = (event: React.PointerEvent<HTMLElement>): void => {
		const current = drag.current;
		if (current === null || event.pointerId !== current.pointerId) {
			return;
		}
		drag.current = null;
		setDragging(false);
		if (event.currentTarget.hasPointerCapture(current.pointerId)) {
			event.currentTarget.releasePointerCapture(current.pointerId);
		}
		resize.commit(current.rem);
	};

	return (
		// A focusable separator is an interactive widget (aria-valuenow, keyboard): the lint rule for static roles does not apply.
		// eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
		<div
			role="separator"
			aria-orientation="vertical"
			aria-label={label}
			aria-valuenow={resize.rem}
			aria-valuemin={resize.min}
			aria-valuemax={resize.max}
			aria-valuetext={`${resize.rem}rem`}
			tabIndex={0}
			data-dragging={dragging ? 'true' : undefined}
			className={HANDLE}
			onPointerDown={(event) => {
				if (event.button !== 0) {
					return;
				}
				event.currentTarget.setPointerCapture(event.pointerId);
				drag.current = { pointerId: event.pointerId, startX: event.clientX, startRem: resize.rem, rem: resize.rem };
				setDragging(true);
			}}
			onPointerMove={(event) => {
				const current = drag.current;
				if (current === null || event.pointerId !== current.pointerId) {
					return;
				}
				current.rem = resize.clamp(current.startRem + (event.clientX - current.startX) / rootFontPx());
				resize.move(current.rem);
			}}
			onPointerUp={end}
			onPointerCancel={end}
			onLostPointerCapture={end}
			onDoubleClick={resize.reset}
			onKeyDown={(event) => {
				if (event.altKey || event.ctrlKey || event.metaKey) {
					return;
				}
				const next = nextRemForKey(event.key, resize.rem, resize);
				if (next === undefined) {
					return;
				}
				event.preventDefault();
				resize.commit(next);
			}}
		>
			{/* The line: shown while hovered, focused or dragged. The 6px around it are the hit area. */}
			<span aria-hidden="true" className={`${LINE} ${dragging ? 'bg-primary' : 'bg-transparent'}`} />
		</div>
	);
}
