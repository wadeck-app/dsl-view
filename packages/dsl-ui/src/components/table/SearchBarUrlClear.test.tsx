import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { UrlParamContext } from '@dsl-ui/context/UrlParamContext.js';
import type { UrlParamService } from '@dsl-ui/context/UrlParamContext.js';

import { SearchBar } from './SearchBar.js';

describe('SearchBar urlParam: emptied box', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	it('removes the URL param (null) instead of leaving "?q="', () => {
		const set = vi.fn();
		const service: UrlParamService = { get: key => (key === 'q' ? 'abc' : null), set };
		render(
			<UrlParamContext.Provider value={service}>
				<SearchBar urlParam="q" />
			</UrlParamContext.Provider>,
		);
		fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } });
		act(() => {
			vi.advanceTimersByTime(500);
		});
		expect(set).toHaveBeenCalledTimes(1);
		expect(set.mock.calls[0][0]).toBe('q');
		expect(set.mock.calls[0][1]).toBeNull();
	});

	it('writes a non-empty text as is', () => {
		const set = vi.fn();
		const service: UrlParamService = { get: () => null, set };
		render(
			<UrlParamContext.Provider value={service}>
				<SearchBar urlParam="q" />
			</UrlParamContext.Provider>,
		);
		fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'x' } });
		act(() => {
			vi.advanceTimersByTime(500);
		});
		expect(set.mock.calls[0][0]).toBe('q');
		expect(set.mock.calls[0][1]).toBe('x');
	});
});
