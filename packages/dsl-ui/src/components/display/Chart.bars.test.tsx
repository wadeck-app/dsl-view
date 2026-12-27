import React from 'react';
import { fireEvent, render } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Same approach as Chart.test.tsx: recharts is replaced by probes that keep the raw props, so the custom bar `shape`
// Chart hands to <Bar> can be called by hand with the props recharts would give it. `Rectangle` stands for the default bar.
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
		Rectangle: (props: Record<string, any>) => <rect data-testid="default-bar" data-fill={props['fill']} />,
	};
});

import { Chart } from './Chart.js';
import type { ChartSeriesConfig } from './Chart.js';

const rows: Array<Record<string, unknown>> = [
	{ day: 'Mon', completed: 5, failed: 0, url: '/runs?day=Mon', label: 'Monday completed runs' },
	{ day: 'Tue', completed: 7, failed: 2, url: 'https://example.com/tue', label: '' },
	{ day: 'Wed', completed: 3, failed: 1, url: null },
];
const bar = (extra: Partial<ChartSeriesConfig> = {}): ChartSeriesConfig =>
	({ key: 'completed', name: 'Completed', type: 'bar', yAxisId: 'left', color: '#0a0', ...extra });

const renderChart = (series: ChartSeriesConfig[], data: unknown[] = rows) =>
	render(<Chart data={data} xAxisKey="day" xAxisType="category" series={series} />);

// The raw props of the last Bar element rendered (the only one in the single-series tests).
const barProps = (): Record<string, any> => {
	const all = rendered.calls.filter(c => c.name === 'Bar');
	return all[all.length - 1]!.props;
};

// What recharts gives `shape` for one bar.
const shapeProps = (index: number, key = 'completed', extra: Record<string, unknown> = {}) => ({
	x: 10,
	y: 20,
	width: 30,
	height: 40,
	fill: '#0a0',
	index,
	payload: rows[index],
	value: rows[index]![key],
	...extra,
});
const drawBar = (props: Record<string, any>, index: number, key = 'completed', extra: Record<string, unknown> = {}) => {
	const el = props['shape'](shapeProps(index, key, extra));
	return render(<svg>{el}</svg>).container.querySelector('svg')!;
};

beforeEach(() => {
	rendered.calls.length = 0;
});
afterEach(() => vi.restoreAllMocks());

describe('Chart bar links (href, hrefKey, labelKey)', () => {
	it('a series href makes every bar an <a> with that url, a named link and a title with the counts', () => {
		renderChart([bar({ href: '/runs?status=ok' })]);
		const svg = drawBar(barProps(), 1);
		const link = svg.querySelector('a')!;
		expect(link.getAttribute('href')).toBe('/runs?status=ok');
		// Fallback name: series name, x value and count.
		expect(link.getAttribute('aria-label')).toBe('Completed, Tue: 7');
		expect(link.querySelector('title')!.textContent).toBe('Completed, Tue: 7');
		expect(link.querySelector('[data-testid="default-bar"]')).not.toBeNull();
	});

	it('the title shows the count of THAT bar, not of the series', () => {
		renderChart([bar({ href: '/x' })]);
		expect(drawBar(barProps(), 0).querySelector('title')!.textContent).toBe('Completed, Mon: 5');
		expect(drawBar(barProps(), 2).querySelector('title')!.textContent).toBe('Completed, Wed: 3');
	});

	it('hrefKey reads the url per row; a row with no value draws a plain bar (no <a>)', () => {
		renderChart([bar({ hrefKey: 'url' })]);
		const props = barProps();
		expect(drawBar(props, 0).querySelector('a')!.getAttribute('href')).toBe('/runs?day=Mon');
		expect(drawBar(props, 1).querySelector('a')!.getAttribute('href')).toBe('https://example.com/tue');
		const plain = drawBar(props, 2);
		expect(plain.querySelector('a')).toBeNull();
		expect(plain.querySelector('[data-testid="default-bar"]')).not.toBeNull();
	});

	it.each([['empty string', ''], ['undefined', undefined], ['null', null], ['a number', 5]])(
		'a hrefKey value that is %s draws a plain bar, without a warning for the absent ones',
		(_label, value) => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
			const data = [{ day: 'Mon', completed: 5, url: value }];
			renderChart([bar({ hrefKey: 'url' })], data);
			const el = barProps()['shape']({ ...shapeProps(0), payload: data[0], value: 5 });
			const svg = render(<svg>{el}</svg>).container;
			expect(svg.querySelector('a')).toBeNull();
			expect(svg.querySelector('[data-testid="default-bar"]')).not.toBeNull();
			// A missing url is data, not a mistake: only a bad one is reported.
			if (typeof value !== 'number') {
				expect(warn).not.toHaveBeenCalled();
			}
		},
	);

	it('labelKey gives the accessible name of each bar; an empty or missing one falls back to the default name', () => {
		renderChart([bar({ hrefKey: 'url', labelKey: 'label' })]);
		const props = barProps();
		expect(drawBar(props, 0).querySelector('a')!.getAttribute('aria-label')).toBe('Monday completed runs');
		// '' falls back.
		expect(drawBar(props, 1).querySelector('a')!.getAttribute('aria-label')).toBe('Completed, Tue: 7');
	});

	it('a labelKey name does not replace the hover title, which keeps the counts', () => {
		renderChart([bar({ hrefKey: 'url', labelKey: 'label' })]);
		expect(drawBar(barProps(), 0).querySelector('title')!.textContent).toBe('Completed, Mon: 5');
	});

	it('accepts an app path and http(s) urls', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const data = ['/a/b?x=1', 'http://h.test/p', 'HTTPS://h.test/p'].map(url => ({ day: 'd', completed: 1, url }));
		renderChart([bar({ hrefKey: 'url' })], data);
		data.forEach((row, i) => {
			const el = barProps()['shape']({ ...shapeProps(0), payload: row, value: 1, index: i });
			expect(render(<svg>{el}</svg>).container.querySelector('a')!.getAttribute('href')).toBe(row.url);
		});
		expect(warn).not.toHaveBeenCalled();
	});

	it.each([
		['javascript:', 'javascript:alert(1)'],
		['data:', 'data:text/html,x'],
		['mailto:', 'mailto:a@b.test'],
		['a protocol-relative url', '//evil.test/x'],
		['a relative path', 'runs/1'],
		['a leading space', ' /runs'],
		['ftp:', 'ftp://h.test/f'],
	])('refuses %s: a plain bar is drawn and the mistake is reported with the value', (_label, url) => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const data = [{ day: 'Mon', completed: 5, url }];
		renderChart([bar({ hrefKey: 'url' })], data);
		const el = barProps()['shape']({ ...shapeProps(0), payload: data[0], value: 5 });
		const svg = render(<svg>{el}</svg>).container;
		expect(svg.querySelector('a')).toBeNull();
		expect(svg.querySelector('[data-testid="default-bar"]')).not.toBeNull();
		expect(warn).toHaveBeenCalledWith(expect.stringContaining(`"${url}"`));
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('[Chart]'));
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('completed'));
	});

	it('a refused series href is reported too, and every bar stays plain', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		renderChart([bar({ href: 'javascript:alert(1)' })]);
		expect(drawBar(barProps(), 0).querySelector('a')).toBeNull();
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('javascript:alert(1)'));
	});

	it('both href and hrefKey: warns, and the per-row hrefKey wins', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		renderChart([bar({ href: '/all', hrefKey: 'url' })]);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('both href and hrefKey'));
		expect(drawBar(barProps(), 0).querySelector('a')!.getAttribute('href')).toBe('/runs?day=Mon');
	});

	it('without href, hrefKey or baseline the bar gets no custom shape and nothing is reported', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		renderChart([bar()]);
		expect(barProps()['shape']).toBeUndefined();
		expect(warn).not.toHaveBeenCalled();
	});

	it('link props on a non-bar series are reported and ignored (no shape on the line or area)', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		renderChart([
			{ key: 'completed', name: 'L', type: 'line', yAxisId: 'left', href: '/x' },
			{ key: 'failed', name: 'A', type: 'area', yAxisId: 'left', hrefKey: 'url', baseline: true },
		]);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('only apply to bar series'));
		expect(rendered.calls.filter(c => c.name === 'Line' || c.name === 'Area').every(c => c.props['shape'] === undefined)).toBe(true);
	});

	it('the two series of a daily chart link independently, each with its own colour', () => {
		renderChart([bar({ hrefKey: 'url' }), bar({ key: 'failed', name: 'Failed', color: '#a00', href: '/failed' })]);
		const [completed, failed] = rendered.calls.filter(c => c.name === 'Bar').slice(-2).map(c => c.props);
		expect(completed!['fill']).toBe('#0a0');
		expect(failed!['fill']).toBe('#a00');
		expect(drawBar(completed!, 0).querySelector('a')!.getAttribute('href')).toBe('/runs?day=Mon');
		expect(drawBar(failed!, 1, 'failed', { fill: '#a00' }).querySelector('a')!.getAttribute('aria-label')).toBe('Failed, Tue: 2');
	});
});

function Where() {
	const loc = useLocation();
	return <output data-testid="where">{loc.pathname + loc.search}</output>;
}

// The bar drawn inside a router, next to a probe showing the current location.
const drawInRouter = (props: Record<string, any>, index: number) => {
	const el = props['shape'](shapeProps(index));
	return render(
		<MemoryRouter initialEntries={['/start']}>
			<svg>{el}</svg>
			<Where />
		</MemoryRouter>,
	);
};

describe('Chart bar links navigate in the app', () => {
	it('a click on an app-path bar goes through the router: default prevented, location changed', () => {
		renderChart([bar({ hrefKey: 'url' })]);
		const { container, getByTestId } = drawInRouter(barProps(), 0);
		const link = container.querySelector('a')!;
		expect(link.getAttribute('href')).toBe('/runs?day=Mon');
		// fireEvent.click returns false when the default action (a full page load) was prevented.
		expect(fireEvent.click(link)).toBe(false);
		expect(getByTestId('where').textContent).toBe('/runs?day=Mon');
	});

	it.each([
		['ctrl', { ctrlKey: true }],
		['meta', { metaKey: true }],
		['shift', { shiftKey: true }],
		['middle button', { button: 1 }],
	])('a %s click is left to the browser: no router navigation, default not prevented', (_label, init) => {
		renderChart([bar({ hrefKey: 'url' })]);
		const { container, getByTestId } = drawInRouter(barProps(), 0);
		expect(fireEvent.click(container.querySelector('a')!, init)).toBe(true);
		expect(getByTestId('where').textContent).toBe('/start');
	});

	it('an http(s) bar stays a plain link: the router is not used', () => {
		renderChart([bar({ hrefKey: 'url' })]);
		const { container, getByTestId } = drawInRouter(barProps(), 1);
		const link = container.querySelector('a')!;
		expect(link.getAttribute('href')).toBe('https://example.com/tue');
		expect(fireEvent.click(link)).toBe(true);
		expect(getByTestId('where').textContent).toBe('/start');
	});

	it('the series href navigates too, and the name and title survive', () => {
		renderChart([bar({ href: '/runs?status=ok' })]);
		const { container, getByTestId } = drawInRouter(barProps(), 1);
		const link = container.querySelector('a')!;
		expect(link.getAttribute('aria-label')).toBe('Completed, Tue: 7');
		expect(link.querySelector('title')!.textContent).toBe('Completed, Tue: 7');
		expect(fireEvent.click(link)).toBe(false);
		expect(getByTestId('where').textContent).toBe('/runs?status=ok');
	});

	it('without a router an app-path bar is a plain anchor, not a crash', () => {
		renderChart([bar({ hrefKey: 'url' })]);
		expect(drawBar(barProps(), 0).querySelector('a')!.getAttribute('href')).toBe('/runs?day=Mon');
	});
});

describe('Chart bar baseline', () => {
	it('a zero value draws a 2px high rect in the series colour on the zero line, instead of nothing', () => {
		renderChart([bar({ key: 'failed', name: 'Failed', color: '#a00', baseline: true })]);
		const svg = drawBar(barProps(), 0, 'failed', { fill: '#a00', height: 0, y: 100 });
		const rect = svg.querySelector('rect')!;
		expect(rect.getAttribute('height')).toBe('2');
		expect(rect.getAttribute('fill')).toBe('#a00');
		expect(rect.getAttribute('x')).toBe('10');
		expect(rect.getAttribute('width')).toBe('30');
		// Sits on the axis, growing up from it.
		expect(rect.getAttribute('y')).toBe('98');
		expect(svg.querySelector('[data-testid="default-bar"]')).toBeNull();
	});

	it('a non-zero value keeps the normal bar', () => {
		renderChart([bar({ key: 'failed', name: 'Failed', baseline: true })]);
		const svg = drawBar(barProps(), 1, 'failed');
		expect(svg.querySelector('[data-testid="default-bar"]')).not.toBeNull();
		expect(svg.querySelector('rect[height="2"]')).toBeNull();
	});

	it.each([['null', null], ['undefined', undefined], ['empty string', '']])(
		'a %s value is not a zero: no baseline is drawn',
		(_label, value) => {
			const data = [{ day: 'Mon', failed: value }];
			renderChart([bar({ key: 'failed', baseline: true })], data);
			const el = barProps()['shape']({ ...shapeProps(0), payload: data[0], value: value as never, height: 0 });
			const svg = render(<svg>{el}</svg>).container;
			expect(svg.querySelector('rect[height="2"]')).toBeNull();
		},
	);

	it('without baseline (or baseline false) a zero value is left to the default bar: no custom shape at all', () => {
		renderChart([bar({ key: 'failed' }), bar({ key: 'failed', baseline: false })]);
		const bars = rendered.calls.filter(c => c.name === 'Bar').slice(-2);
		expect(bars.map(c => c.props['shape'])).toEqual([undefined, undefined]);
	});

	it('a baseline never turns the chart into the empty state: zeros keep the plot', () => {
		const zeros = [{ day: 'Mon', failed: 0 }, { day: 'Tue', failed: 0 }];
		const { queryByText, getByTestId } = renderChart([bar({ key: 'failed', baseline: true })], zeros);
		expect(queryByText('No data')).toBeNull();
		expect(getByTestId('ComposedChart')).toBeInTheDocument();
	});

	it('a linked zero bar keeps its link: the baseline is inside the <a>, with the count in the title', () => {
		renderChart([bar({ key: 'failed', name: 'Failed', hrefKey: 'url', baseline: true })]);
		const svg = drawBar(barProps(), 0, 'failed', { height: 0, y: 100 });
		const link = svg.querySelector('a')!;
		expect(link.getAttribute('href')).toBe('/runs?day=Mon');
		expect(link.querySelector('rect[height="2"]')).not.toBeNull();
		expect(link.querySelector('title')!.textContent).toBe('Failed, Mon: 0');
	});

	it('a baseline on a row with no url is a plain (unlinked) baseline', () => {
		const data = [{ day: 'Mon', failed: 0 }];
		renderChart([bar({ key: 'failed', hrefKey: 'url', baseline: true })], data);
		const el = barProps()['shape']({ ...shapeProps(0), payload: data[0], value: 0, height: 0 });
		const svg = render(<svg>{el}</svg>).container;
		expect(svg.querySelector('a')).toBeNull();
		expect(svg.querySelector('rect[height="2"]')).not.toBeNull();
	});
});
