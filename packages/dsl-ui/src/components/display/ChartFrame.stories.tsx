import type { Meta, StoryObj } from '@storybook/react';
import React from 'react';

import { useElementWidth } from '../../hooks/useElementWidth.js';
import { BoxGlyph } from './BoxGlyph.js';
import { CHART_PALETTE } from './chartFormat.js';
import { ChartFrame, chartMarkProps, useChartHover } from './ChartFrame.js';
import { ChartAxisText, ChartHitArea, ChartHoverBand, ChartLegend, ChartLegendItem, ChartSvg, ChartYGrid } from './ChartParts.js';

const meta: Meta<typeof ChartFrame> = {
	title: 'Display/ChartFrame',
	component: ChartFrame,
	parameters: { layout: 'padded' },
};
export default meta;
type Story = StoryObj<typeof ChartFrame>;

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
const values = [12, 30, 22, 41, 36, 50];
const H = 180;
const LEFT = 36;
const BOTTOM = 24;
const y = (v: number): number => H - BOTTOM - (v / 50) * (H - BOTTOM - 10);

// The frame is measured by useElementWidth: the chart is drawn at the real width of its box. Tab to a column: it opens the same tooltip as the mouse.
function BarsDemo() {
	const hover = useChartHover();
	const [frameRef, measured] = useElementWidth({ fallback: 420, min: 200 });
	const colW = (measured - LEFT) / months.length;
	return (
		<ChartFrame
			hover={hover}
			frameRef={frameRef}
			className="relative w-full max-w-xl"
			note={<p className="mb-1 text-xs text-muted">Hover a column, or Tab to it.</p>}
			legend={
				<ChartLegend label="Series" className="mt-2">
					<ChartLegendItem color={CHART_PALETTE[0]}>Orders</ChartLegendItem>
					<ChartLegendItem color={CHART_PALETTE[1]} shape="line" title="A second kind of marker">
						Target
					</ChartLegendItem>
				</ChartLegend>
			}
		>
			<ChartSvg width={measured} height={H} label="Orders by month" role="group">
				<ChartYGrid ticks={[0, 25, 50]} y={y} x1={LEFT} x2={measured} labelX={LEFT - 6} />
				{months.map((m, i) => {
					const lines = [m, `${values[i]} orders`];
					return (
						<g key={m} {...hover.over(i, lines)} {...hover.focus(i, lines)} {...chartMarkProps({ label: lines.join(': '), focusable: true, describedBy: hover.tipId })}>
							{hover.hi === i ? <ChartHoverBand x={LEFT + i * colW} width={colW} top={4} height={H - BOTTOM} /> : null}
							<rect x={LEFT + i * colW + 8} y={y(values[i]!)} width={Math.max(colW - 16, 1)} height={H - BOTTOM - y(values[i]!)} fill={CHART_PALETTE[0]} />
							<ChartHitArea x={LEFT + i * colW} y={4} width={colW} height={H - BOTTOM} />
							<ChartAxisText x={LEFT + i * colW + colW / 2} y={H - 8} hot={hover.hi === i}>
								{m}
							</ChartAxisText>
						</g>
					);
				})}
			</ChartSvg>
		</ChartFrame>
	);
}

export const BarsWithHover: Story = { render: () => <BarsDemo /> };

const spread = [
	{ name: 'Group A', stats: { p10: 12, p25: 20, median: 31, p75: 44, p90: 58 }, outliers: [75], dashed: false },
	{ name: 'Group B', stats: { p10: 5, p25: 9, median: 14, p75: 22, p90: 30 }, outliers: [], dashed: true },
];
const BW = 300;
const scale = (v: number): number => 24 + (v / 80) * (BW - 48);

export const BoxPlot: Story = {
	render: () => (
		<ChartSvg width={BW} height={110} label="Spread by group" role="group">
			{spread.map((s, i) => (
				<BoxGlyph key={s.name} stats={s.stats} scale={scale} orientation="horizontal" center={30 + i * 44} thickness={22} outliers={s.outliers} dashed={s.dashed} format={v => `${v} ms`} subject={s.name} />
			))}
		</ChartSvg>
	),
};

export const BoxPlotVertical: Story = {
	render: () => (
		<ChartSvg width={160} height={220} label="Spread" role="group">
			<BoxGlyph stats={spread[0]!.stats} scale={v => 200 - (v / 80) * 180} orientation="vertical" center={80} thickness={36} outliers={[75]} title="Group A" className="fill-primary/30 stroke-primary" />
		</ChartSvg>
	),
};
