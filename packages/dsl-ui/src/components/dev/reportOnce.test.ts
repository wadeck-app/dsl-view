import { afterEach, describe, expect, it, vi } from 'vitest';

describe('reportOnce', () => {
	afterEach(() => {
		vi.restoreAllMocks();
		vi.resetModules();
	});

	// The "already said" memory lives in the module: take a fresh copy for each test.
	const load = async () => (await import('./reportOnce.js')).reportOnce;

	it('logs a message the first time with the given logger, and never again', async () => {
		const reportOnce = await load();
		const log = vi.fn();
		reportOnce('same', log);
		reportOnce('same', log);
		reportOnce('same', log);
		expect(log).toHaveBeenCalledTimes(1);
		expect(log).toHaveBeenCalledWith('same');
	});

	it('tracks messages independently, whatever the logger', async () => {
		const reportOnce = await load();
		const first = vi.fn();
		const second = vi.fn();
		reportOnce('one', first);
		reportOnce('two', second);
		reportOnce('one', second);
		expect(first).toHaveBeenCalledTimes(1);
		expect(second).toHaveBeenCalledTimes(1);
		expect(second).toHaveBeenCalledWith('two');
	});

	it('warns on the console by default', async () => {
		const reportOnce = await load();
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		reportOnce('default logger');
		reportOnce('default logger');
		expect(warn).toHaveBeenCalledTimes(1);
		expect(warn).toHaveBeenCalledWith('default logger');
	});
});

describe('reportOnceByKey', () => {
	afterEach(() => {
		vi.restoreAllMocks();
		vi.resetModules();
	});

	it('logs once per key whatever the text, and builds the text only that once', async () => {
		const { reportOnceByKey } = await import('./reportOnce.js');
		const log = vi.fn();
		const build = vi.fn((n: number) => `value ${n}`);
		for (let i = 0; i < 5; i += 1) {
			reportOnceByKey('ticking', () => build(i), log);
		}
		expect(log).toHaveBeenCalledTimes(1);
		expect(log).toHaveBeenCalledWith('value 0');
		expect(build).toHaveBeenCalledTimes(1);
	});

	it('keeps two keys apart, and a key does not silence a plain message of the same text', async () => {
		const { reportOnce, reportOnceByKey } = await import('./reportOnce.js');
		const log = vi.fn();
		reportOnceByKey('a', () => 'one', log);
		reportOnceByKey('b', () => 'two', log);
		reportOnce('a', log);
		expect(log.mock.calls.map(call => call[0])).toEqual(['one', 'two', 'a']);
	});

	it('is forgotten by resetReportedMessages', async () => {
		const { reportOnceByKey, resetReportedMessages } = await import('./reportOnce.js');
		const log = vi.fn();
		reportOnceByKey('k', () => 'x', log);
		resetReportedMessages();
		reportOnceByKey('k', () => 'x', log);
		expect(log).toHaveBeenCalledTimes(2);
	});
});
