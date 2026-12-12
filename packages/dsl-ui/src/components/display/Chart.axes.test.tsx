import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Same approach as Chart.bars.test.tsx: recharts is replaced by probes that keep the raw props, so what Chart hands to the
// axes and the tooltip can be called by hand.
const rendered = vi.hoisted(() => ({ calls: [] as Array<{ name: string; props: Record<string, any> }> }));

vi.mock('recharts', () => {
	const probe = (name: string) => (props: Record<string, unknown>) => {
		rendered.calls.push({ name, props });
		return <div data-testid={name}>{props['children'] as React.ReactNode}</div>;
	};
	return {
		Area: probe('Area'),
		Bar: probe('Bar'),
		CartesianGrid: probe('CartesianGrid'),
		ComposedChart: probe('ComposedChart'),
		Legend: probe('Legend'),
		Line: probe('Line'),
		ResponsiveContainer: probe('ResponsiveContainer'),
		Tooltip: probe('Tooltip'),
		XAxis: probe('XAxis'),
		YAxis: probe('YAxis'),
		Rectangle: probe('Rectangle'),
		DefaultTooltipContent: (props: Record<string, any>) => <div data-testid="default-tooltip">{String(props['label'])}</div>,
	};
});

import { Chart } from './Chart.js';
import type { ChartProps } from './Chart.js';

const rows = [
	{ day: 'd1', tick: 'T', title: 'Tuesday 3 Mar', note: '2 runs retried', n: 1 },
	{ day: 'd2', tick: 'T', title: 'Thursday 5 Mar', note: '', n: 2 },
	{ day: 'd3', tick: 'S', n: 1 },
];
const series: ChartProps['series'] = [{ key: 'n', name: 'Runs', type: 'bar', yAxisId: 'left' }];

const renderChart = (extra: Partial<ChartProps> = {}) =>
	render(<Chart data={rows} xAxisKey="day" xAxisType="category" series={series} {...extra} />);
const last = (name: string): Record<string, any> => {
	const all = rendered.calls.filter(c => c.name === name);
	return all[all.length - 1]!.props;
};

beforeEach(() => {
	rendered.calls.length = 0;
});

describe('Chart ariaLabel', () => {
	it('names the chart as a group with the summary text', () => {
		renderChart({ ariaLabel: 'Runs of the week: 4 completed, 1 failed' });
		expect(screen.getByRole('group', { name: 'Runs of the week: 4 completed, 1 failed' })).toBeInTheDocument();
	});

	it('is no group without the prop', () => {
		renderChart();
		expect(screen.queryByRole('group')).toBeNull();
	});
});

describe('Chart xLabelKey', () => {
	it('keeps xAxisKey as the column id and reads the tick text from the label field', () => {
		renderChart({ xLabelKey: 'tick' });
		const x = last('XAxis');
		expect(x['dataKey']).toBe('day');
		expect([0, 1, 2].map(i => x['tickFormatter'](rows[i]!.day, i))).toEqual(['T', 'T', 'S']);
	});

	it('falls back to the formatted category value when the row has no label', () => {
		renderChart({ xLabelKey: 'missing' });
		expect(last('XAxis')['tickFormatter']('d1', 0)).toBe('d1');
	});
});

describe('Chart tooltip heading and note', () => {
	it('uses the tooltipTitleKey field as heading, the tick label otherwise', () => {
		renderChart({ tooltipTitleKey: 'title' });
		const format = last('Tooltip')['labelFormatter'];
		expect(format('d1', [{ payload: rows[0] }])).toBe('Tuesday 3 Mar');
		// A row without the field falls back to the default heading.
		expect(format('d3', [{ payload: rows[2] }])).toBe('d3');
	});

	it('the heading defaults to the xLabelKey text when only that is set', () => {
		renderChart({ xLabelKey: 'tick' });
		expect(last('Tooltip')['labelFormatter']('d1', [{ payload: rows[0] }])).toBe('T');
	});

	it('shows the tooltipNoteKey line under the values, and nothing when the field is empty', () => {
		renderChart({ tooltipNoteKey: 'note' });
		const content = last('Tooltip')['content'];
		const withNote = render(content({ active: true, label: 'd1', payload: [{ payload: rows[0] }] }));
		expect(screen.getByText('2 runs retried')).toBeInTheDocument();
		withNote.unmount();
		render(content({ active: true, label: 'd2', payload: [{ payload: rows[1] }] }));
		expect(screen.queryByText('2 runs retried')).toBeNull();
	});

	it('draws the tooltip outside the chart (a portal), so a card with overflow hidden cannot cut it', () => {
		const { container } = renderChart();
		const content = last('Tooltip')['content'];
		const tip = render(content({ active: true, label: 'd1', payload: [{ payload: rows[0] }] }));
		const card = screen.getByRole('tooltip');
		expect(container.contains(card)).toBe(false);
		expect(card).toHaveClass('fixed');
		tip.unmount();
	});

	it('draws no tooltip while nothing is hovered', () => {
		renderChart();
		const content = last('Tooltip')['content'];
		expect(content({ active: false, payload: [] })).toBeNull();
		expect(content({ active: true, payload: [] })).toBeNull();
	});
});

describe('Chart axes', () => {
	it('sizes each y axis to its labels instead of a fixed 90px', () => {
		renderChart();
		const narrow = last('YAxis')['width'];
		expect(narrow).toBeLessThan(50);
		rendered.calls.length = 0;
		// Compared with the narrow one, not with a number: the compact notation of a large value depends on the ICU data of the machine.
		renderChart({ data: [{ day: 'd1', n: 1234567 }], yFormat: 'number' });
		expect(last('YAxis')['width']).toBeGreaterThan(narrow);
	});

	it('xTickInterval all draws every label; the default leaves the automatic skipping', () => {
		renderChart({ xTickInterval: 'all' });
		expect(last('XAxis')['interval']).toBe(0);
		rendered.calls.length = 0;
		renderChart();
		expect(last('XAxis')['interval']).toBeUndefined();
	});

	it('yAllowDecimals false gives integer ticks on every y axis; default allows decimals', () => {
		renderChart({ yAllowDecimals: false, series: [...series, { key: 'm', name: 'M', type: 'line', yAxisId: 'right' }] });
		const ys = rendered.calls.filter(c => c.name === 'YAxis');
		expect(ys).toHaveLength(2);
		expect(ys.every(c => c.props['allowDecimals'] === false)).toBe(true);
		rendered.calls.length = 0;
		renderChart();
		expect(last('YAxis')['allowDecimals']).toBe(true);
	});

	it('showYAxis false hides the y axes and keeps the x labels', () => {
		renderChart({ showYAxis: false });
		expect(last('YAxis')['hide']).toBe(true);
		expect(last('XAxis')['hide']).toBe(false);
	});

	it('shows the y axis by default', () => {
		renderChart();
		expect(last('YAxis')['hide']).toBe(false);
	});
});
