import { describe, expect, it, vi } from 'vitest';

import { fakeHost } from './fakeHost.testkit.js';
import type { SourceEmitter } from './hostTypes/sourceTypes.js';

// The kit stands in for a host: a request it cannot build is a source error (a real host answers {ok:false}), never an exception out of `subscribe`
// (which runs from an effect, and from a timer when the source polls).
describe('fakeHost source type', () => {
	function emitter(): { emit: SourceEmitter; data: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> } {
		const data = vi.fn();
		const error = vi.fn();
		return { emit: { loading: vi.fn(), data, error } as unknown as SourceEmitter, data, error };
	}

	it('reports a placeholder of the query part with no value as a source error instead of throwing', () => {
		const { emit, error } = emitter();
		const fetcher = vi.fn(async () => ({}));
		const stop = fakeHost(fetcher).sourceTypes['http']!.subscribe({ $type: 'http', url: 'GET /api/x?filter={filter}' }, {}, emit);
		expect(error).toHaveBeenCalledTimes(1);
		expect(String(error.mock.calls[0]![0])).toContain('{filter}');
		expect(fetcher).not.toHaveBeenCalled();
		stop();
	});

	it('answers with the data of the fetcher for a request it can build', async () => {
		const { emit, data } = emitter();
		const fetcher = vi.fn(async () => ({ ok: 1 }));
		const stop = fakeHost(fetcher).sourceTypes['http']!.subscribe({ $type: 'http', url: 'GET /api/x' }, {}, emit);
		await vi.waitFor(() => expect(data).toHaveBeenCalledWith({ ok: 1 }));
		stop();
	});
});
