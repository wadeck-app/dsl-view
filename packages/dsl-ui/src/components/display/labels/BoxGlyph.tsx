import React from 'react';

import { reportAuthoringMistakeByKey } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { chartMarkProps } from '../charts/ChartFrame.js';

/** The summary of a distribution: the box is the middle half, the whiskers run from `p10` to `p90`. */
export interface BoxStats {
	p10: number;
	p25: number;
	median: number;
	p75: number;
	p90: number;
}

export interface BoxZone {
	id: string;
	from: number;
	to: number;
	text: (format: (v: number) => string) => string;
}

const STAT_KEYS = ['p10', 'p25', 'median', 'p75', 'p90'] as const;

/** What is wrong with the stats, or null: a value that is not a finite number, or percentiles that are not in order. */
export function boxStatsProblem(stats: BoxStats): string | null {
	if (typeof stats !== 'object' || stats === null) {
		return `stats must be an object with ${STAT_KEYS.join(', ')}, received ${JSON.stringify(stats) ?? String(stats)}`;
	}
	for (const key of STAT_KEYS) {
		if (typeof stats[key] !== 'number' || !Number.isFinite(stats[key])) {
			return `stats.${key} must be a finite number, received ${JSON.stringify(stats[key]) ?? String(stats[key])}`;
		}
	}
	for (let i = 1; i < STAT_KEYS.length; i++) {
		if (stats[STAT_KEYS[i - 1]!] > stats[STAT_KEYS[i]!]) {
			return `stats must grow from p10 to p90, but ${STAT_KEYS[i - 1]} (${stats[STAT_KEYS[i - 1]!]}) is above ${STAT_KEYS[i]} (${stats[STAT_KEYS[i]!]})`;
		}
	}
	return null;
}

// @formatter:off
/** The parts of a box from the low end to the high end, with what each one says. */
export function boxZones(s: BoxStats): BoxZone[] {
	return [
		{ id: 'whisker-low', from: s.p10, to: s.p25, text: f => `Whisker, 10th to 25th percentile: ${f(s.p10)} to ${f(s.p25)}. The next 15% of the values.` },
		{ id: 'box-low', from: s.p25, to: s.median, text: f => `Box, lower half: ${f(s.p25)} to ${f(s.median)}. A quarter of the values.` },
		{ id: 'box-high', from: s.median, to: s.p75, text: f => `Box, upper half: ${f(s.median)} to ${f(s.p75)}. A quarter of the values.` },
		{ id: 'whisker-high', from: s.p75, to: s.p90, text: f => `Whisker, 75th to 90th percentile: ${f(s.p75)} to ${f(s.p90)}. The next 15% of the values.` },
	];
}
// @formatter:on

export interface BoxGlyphProps {
	stats: BoxStats;
	/** Value to pixel on the value axis. */
	scale: (v: number) => number;
	orientation: 'vertical' | 'horizontal';
	/** Pixel of the glyph on the other axis. */
	center: number;
	/** Width of the box on the other axis, in px. */
	thickness: number;
	/** Tailwind classes of the box (fill and stroke), written out in full. Default `fill-content/15 stroke-content`. */
	className?: string;
	/** Tailwind class of the outlier points. Default `fill-muted`. */
	outlierClassName?: string;
	/** Draws the outline dashed: few data. */
	dashed?: boolean;
	/** Values beyond the whiskers, drawn as points. */
	outliers?: number[];
	/** Accessible name of the whole glyph. With `format` and no `title` the name is the five numbers, so the glyph can be read from the keyboard. */
	title?: string;
	/** With a formatter each part of the glyph (each whisker, each half of the box, the median, each outlier) gets its own tooltip and highlight for the mouse. */
	format?: (v: number) => string;
	/** Names whose glyph it is; prefixes the tooltips of the parts. */
	subject?: string;
	/** Smallest length of the box on the value axis, in px: a box whose quartiles are almost the same stays visible, centred on its real place. */
	minLen?: number;
}

const CAP = 5;
const OUTLINE = 'stroke-content';

/** What a screen reader says for the glyph when the caller gave no title: the five numbers, formatted. */
function summary(stats: BoxStats, format: (v: number) => string, lead: string): string {
	return `${lead}10th percentile ${format(stats.p10)}, 25th ${format(stats.p25)}, median ${format(stats.median)}, 75th ${format(stats.p75)}, 90th ${format(stats.p90)}.`;
}

/**
 * A box-and-whisker glyph: the box is the middle half (25th to 75th percentile), the line inside is the median, the
 * whiskers run from the 10th to the 90th percentile. It goes inside an SVG drawing. The caller gives the scale and the
 * centre of the glyph on the other axis.
 *
 * Stats that are not finite numbers in order from `p10` to `p90` draw nothing and are reported once.
 * The glyph is a focus stop (an image with a name) when it has a `title` or a `format`; the tooltips of its parts are for the mouse, and the name carries the same numbers.
 */
export function BoxGlyph({
	stats,
	scale,
	orientation,
	center,
	thickness,
	className = 'fill-content/15 stroke-content',
	outlierClassName = 'fill-muted',
	dashed = false,
	outliers = [],
	title,
	format,
	subject,
	minLen,
}: BoxGlyphProps) {
	const problem = boxStatsProblem(stats);
	if (problem !== null) {
		reportAuthoringMistakeByKey('BoxGlyph.stats', () => `BoxGlyph: ${problem}; the glyph is not drawn.`);
		return null;
	}
	const half = thickness / 2;
	const vertical = orientation === 'vertical';
	const dash = dashed ? '3 2' : undefined;
	const lead = subject ? `${subject}: ` : '';
	const name = title ?? (format ? summary(stats, format, lead) : undefined);
	// The points of the glyph on the value axis; a scale that gives a non-finite pixel would write NaN into the drawing.
	const px = (v: number): number => {
		const pixel = scale(v);
		if (!Number.isFinite(pixel)) {
			reportAuthoringMistakeByKey('BoxGlyph.scale', () => `BoxGlyph: scale(${v}) is ${String(pixel)}, not a finite pixel; check the domain of the scale.`);
			return 0;
		}
		return pixel;
	};
	const along = (a: number, b: number): React.ReactElement =>
		vertical ? (
			<line x1={center} x2={center} y1={px(a)} y2={px(b)} className={OUTLINE} strokeWidth={1.5} strokeDasharray={dash} />
		) : (
			<line x1={px(a)} x2={px(b)} y1={center} y2={center} className={OUTLINE} strokeWidth={1.5} strokeDasharray={dash} />
		);
	const across = (v: number, size: number, width: number, dashPattern?: string): React.ReactElement =>
		vertical ? (
			<line x1={center - size} x2={center + size} y1={px(v)} y2={px(v)} className={OUTLINE} strokeWidth={width} strokeDasharray={dashPattern} />
		) : (
			<line x1={px(v)} x2={px(v)} y1={center - size} y2={center + size} className={OUTLINE} strokeWidth={width} strokeDasharray={dashPattern} />
		);
	const q1 = px(stats.p25);
	const q3 = px(stats.p75);
	const actual = Math.abs(q3 - q1);
	const len = Math.max(minLen ?? 2, actual);
	const lo = Math.min(q1, q3) - (minLen === undefined ? 0 : (len - actual) / 2);
	const hit = Math.max(thickness, 14);
	const zoneClass = 'fill-transparent stroke-transparent hover:fill-primary/20 hover:stroke-primary/60';
	// An invisible band over [a, b] on the value axis, as wide as the glyph, that carries the tooltip and lights the part on hover.
	const zone = (key: string, a: number, b: number, text: string): React.ReactElement => {
		const start = Math.min(px(a), px(b));
		const length = Math.max(4, Math.abs(px(b) - px(a)));
		const pad = length === 4 ? 2 : 0;
		return vertical ? (
			<rect key={key} data-zone={key} x={center - hit / 2} y={start - pad} width={hit} height={length} className={zoneClass}>
				<title>{`${lead}${text}`}</title>
			</rect>
		) : (
			<rect key={key} data-zone={key} x={start - pad} y={center - hit / 2} width={length} height={hit} className={zoneClass}>
				<title>{`${lead}${text}`}</title>
			</rect>
		);
	};
	const mark = name === undefined ? {} : chartMarkProps({ label: name, focusable: true, role: 'img' });
	return (
		<g data-glyph="box" {...mark}>
			{title && !format ? <title>{title}</title> : null}
			{along(stats.p10, stats.p90)}
			{across(stats.p10, CAP, 1.5, dash)}
			{across(stats.p90, CAP, 1.5, dash)}
			{vertical ? (
				<rect data-part="box" x={center - half} y={lo} width={thickness} height={len} strokeWidth={1.5} strokeDasharray={dash} className={className} />
			) : (
				<rect data-part="box" x={lo} y={center - half} width={len} height={thickness} strokeWidth={1.5} strokeDasharray={dash} className={className} />
			)}
			{across(stats.median, half + 2, 3)}
			{outliers.map((v, i) => (
				<circle key={i} data-part="outlier" cx={vertical ? center : px(v)} cy={vertical ? px(v) : center} r={2.2} className={outlierClassName}>
					{format ? <title>{`${lead}one value beyond the whiskers: ${format(v)}.`}</title> : null}
				</circle>
			))}
			{format ? (
				<>
					{boxZones(stats).map(z => zone(z.id, z.from, z.to, z.text(format)))}
					{zone('median', stats.median, stats.median, `Median: ${format(stats.median)}. Half of the values are below it.`)}
				</>
			) : null}
		</g>
	);
}
