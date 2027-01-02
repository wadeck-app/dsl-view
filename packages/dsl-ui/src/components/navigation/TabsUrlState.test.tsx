import { fireEvent, render, screen } from '@testing-library/react';
import React, { useMemo, useState } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { UrlParamContext, type UrlParamService } from '@dsl-ui/context/UrlParamContext.js';

import { PageTabs } from './PageTabs.js';
import { RouterProvider } from './RouterProvider.js';
import { Tabs } from './Tabs.js';

// The URL of the fake host survives an unmount, like a reload or a shared link.
let url: Record<string, string> = {};

function Host({ children }: { children: React.ReactNode }) {
	const [, setRevision] = useState(0);
	const service = useMemo<UrlParamService>(
		() => ({
			get: (key) => url[key] ?? null,
			set: (key, value) => {
				if (value === null) {
					delete url[key];
				} else {
					url[key] = value;
				}
				setRevision((revision) => revision + 1);
			},
		}),
		[]
	);
	// A new object per render, so that the consumers of the context draw again.
	return <UrlParamContext.Provider value={{ ...service }}>{children}</UrlParamContext.Provider>;
}

const TABS = [
	{ key: 'one', label: 'One', children: 'first panel' },
	{ key: 'two', label: 'Two', children: 'second panel' },
];
const PAGE_TABS = TABS.map(({ key, label, children }) => ({ id: key, label, children }));

const select = (name: string) => fireEvent.mouseDown(screen.getByRole('tab', { name }), { button: 0 });
const selected = () => screen.getAllByRole('tab').filter((tab) => tab.getAttribute('aria-selected') === 'true').map((tab) => tab.textContent);

afterEach(() => {
	url = {};
	vi.restoreAllMocks();
});

describe('Tabs: the selected tab is URL state', () => {
	it('writes the selection to "tab" and restores it on the next mount', () => {
		const onChange = vi.fn();
		const first = render(<Host><Tabs tabs={TABS} onChange={onChange} /></Host>);
		select('Two');
		expect(url).toEqual({ tab: 'two' });
		expect(onChange).toHaveBeenCalledWith('two');
		first.unmount();

		render(<Host><Tabs tabs={TABS} /></Host>);
		expect(selected()).toEqual(['Two']);
		expect(screen.getByRole('tabpanel')).toHaveTextContent('second panel');
	});

	it('uses the name given by urlParam', () => {
		render(<Host><Tabs tabs={TABS} urlParam="step" /></Host>);
		select('Two');
		expect(url).toEqual({ step: 'two' });
	});

	it('shows defaultTab when the URL names no known tab', () => {
		url = { tab: 'gone' };
		render(<Host><Tabs tabs={TABS} defaultTab="two" /></Host>);
		expect(selected()).toEqual(['Two']);
	});

	it('leaves the URL alone with urlState false, or when the caller controls the value', () => {
		const own = render(<Host><Tabs tabs={TABS} urlState={false} /></Host>);
		select('Two');
		expect(selected()).toEqual(['Two']);
		own.unmount();

		render(<Host><Tabs tabs={TABS} value="one" onChange={() => undefined} /></Host>);
		select('Two');
		expect(url).toEqual({});
	});

	it('keeps the selection in the component when the host provides no UrlParamContext', () => {
		render(<Tabs tabs={TABS} />);
		select('Two');
		expect(selected()).toEqual(['Two']);
	});

	it('reports two mounted tab strips sharing one URL param', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Host><Tabs tabs={TABS} /><Tabs tabs={TABS} /></Host>);
		const reports = [...error.mock.calls, ...warn.mock.calls].flat().join('\n');
		expect(reports).toContain('share the URL param "tab"');
	});
});

describe('Tabs with the real RouterProvider', () => {
	function Where() {
		return <output>{useLocation().search}</output>;
	}
	const app = (entry: string) =>
		render(
			<MemoryRouter initialEntries={[entry]}>
				<RouterProvider>
					<Tabs tabs={TABS} />
					<Where />
				</RouterProvider>
			</MemoryRouter>
		);

	it('restores a shared link and writes the next selection next to the other params', () => {
		app('/page?id=7&tab=two');
		expect(selected()).toEqual(['Two']);
		select('One');
		expect(screen.getByRole('status')).toHaveTextContent('?id=7&tab=one');
		expect(selected()).toEqual(['One']);
	});
});

describe('PageTabs: the selected tab is URL state', () => {
	it('writes the selection to "tab" by default and restores it', () => {
		const first = render(<Host><PageTabs tabs={PAGE_TABS} /></Host>);
		fireEvent.click(screen.getByRole('tab', { name: 'Two' }));
		expect(url).toEqual({ tab: 'two' });
		first.unmount();

		render(<Host><PageTabs tabs={PAGE_TABS} /></Host>);
		expect(selected()).toEqual(['Two']);
	});

	it('leaves the URL alone with urlState false', () => {
		render(<Host><PageTabs tabs={PAGE_TABS} urlState={false} /></Host>);
		fireEvent.click(screen.getByRole('tab', { name: 'Two' }));
		expect(selected()).toEqual(['Two']);
		expect(url).toEqual({});
	});
});
