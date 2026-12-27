import React from 'react';

import { reportAuthoringMistakeByKey } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { ChartTip, type ChartTipData } from './_ChartTip.js';

/** The column under the pointer or the focus, and the tooltip that follows it. One per chart. */
export interface ChartHover {
	/** Index of the lit column, or null. */
	hi: number | null;
	tip: ChartTipData | null;
	/** Id of the tooltip, read by `stop`; only `ChartFrame` needs it. */
	tipId: string;
	/** Everything an element needs to be a stop of this chart: a focus stop (tabIndex 0), described by the tooltip, lighting its column and opening the tooltip on hover and on focus. Spread it on the mark; the one way to wire a tooltip, so no id is passed by hand. */
	stop: (index: number, lines: string[]) => React.HTMLAttributes<Element>;
	/** Pointer props for a column: lights it and opens its tooltip. */
	over: (index: number, lines: string[]) => { onMouseMove: (e: React.MouseEvent) => void };
	/** Focus props for a mark: lights its column and, with `lines`, opens the same tooltip under the mark while it has the keyboard focus. */
	focus: (index: number, lines?: string[]) => { onFocus: (e: React.FocusEvent<Element>) => void; onBlur: () => void };
	leave: () => void;
}

export function useChartHover(): ChartHover {
	const [hi, setHi] = React.useState<number | null>(null);
	const [tip, setTip] = React.useState<ChartTipData | null>(null);
	const tipId = React.useId();
	const self: ChartHover = {
		hi,
		tip,
		tipId,
		over: (index, lines) => ({
			onMouseMove: e => {
				setHi(index);
				setTip({ x: e.clientX, y: e.clientY, lines });
			},
		}),
		focus: (index, lines) => ({
			onFocus: e => {
				setHi(index);
				if (lines !== undefined && lines.length > 0) {
					// No pointer: the tooltip hangs from the bottom of the mark, which ChartTip offsets by 14px.
					const box = e.currentTarget.getBoundingClientRect();
					setTip({ x: box.left + box.width / 2, y: box.bottom - 14, lines });
				}
			},
			onBlur: () => {
				setHi(null);
				setTip(null);
			},
		}),
		stop: (index, lines) => ({ tabIndex: 0, 'aria-describedby': tipId, ...self.over(index, lines), ...self.focus(index, lines) }),
		leave: () => {
			setHi(null);
			setTip(null);
		},
	};
	return self;
}

export interface ChartFrameProps {
	hover?: ChartHover;
	className?: string;
	style?: React.CSSProperties;
	/** Above the drawing. */
	note?: React.ReactNode;
	/** Under the drawing. */
	legend?: React.ReactNode;
	/** Ref of the frame: pass the ref of `useElementWidth` to draw the chart at the real width of the frame. */
	frameRef?: React.Ref<HTMLDivElement>;
	children: React.ReactNode;
}

/**
 * The box around a chart: it clears the hover when the pointer leaves, shows the tooltip, and holds a `note` above and
 * a `legend` under the drawing. It does not measure itself: pass the ref of `useElementWidth` as `frameRef` and give the
 * width to the drawing.
 */
export function ChartFrame({ hover, className = 'relative', style, note, legend, frameRef, children }: ChartFrameProps) {
	const [frame, setFrame] = React.useState<HTMLDivElement | null>(null);
	const setRef = React.useCallback(
		(el: HTMLDivElement | null) => {
			setFrame(el);
			if (typeof frameRef === 'function') {
				frameRef(el);
			} else if (frameRef) {
				(frameRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
			}
		},
		[frameRef]
	);
	return (
		<div ref={setRef} className={className} style={style} onMouseLeave={hover?.leave}>
			{note}
			{children}
			{legend}
			{hover ? <ChartTip tip={hover.tip} id={hover.tipId} host={frame} /> : null}
		</div>
	);
}

type MarkProps = {
	/** What a screen reader reads: the caller writes it. Required for a mark that is focusable or opens something, since an unnamed focus stop says nothing. */
	label: string;
	/** Opens what the mark stands for: the mark becomes a link (Enter opens it) and is focusable. */
	onOpen?: () => void;
	/** Makes a mark focusable without `onOpen`, to read it or to show its tooltip. @default true when `onOpen` is given */
	focusable?: boolean;
	role?: 'link' | 'img';
};

/**
 * Props that make a mark reachable without a mouse. With `onOpen` it is a link; otherwise it is focusable only when `focusable` says so.
 * A mark that is neither is not given the props of a control: it only keeps its `label`.
 */
export function chartMarkProps({ onOpen, label, focusable = !!onOpen, role }: MarkProps): React.SVGProps<SVGGElement> {
	if ((focusable || onOpen) && (typeof label !== 'string' || label.trim() === '')) {
		reportAuthoringMistakeByKey('chartMarkProps.label', () => 'chartMarkProps: a focusable mark needs a label (a screen reader would stop on it and say nothing), received ' + (JSON.stringify(label) ?? String(label)) + '.');
	}
	return {
		className: onOpen ? 'cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary' : focusable ? 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary' : undefined,
		tabIndex: focusable ? 0 : undefined,
		role: role ?? (onOpen ? 'link' : focusable ? 'img' : undefined),
		'aria-label': label,
		onClick: onOpen ? () => onOpen() : undefined,
		onKeyDown: onOpen ? e => (e.key === 'Enter' ? onOpen() : undefined) : undefined,
	};
}
