import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import React from 'react';

import type { ComponentRegistryEntry, RegistryRenderProps } from './ComponentRegistry.js';
import { createRegistry } from './ComponentRegistry.js';
import { GenericPageRunner } from './GenericPageRunner.js';
import { findUnknownKeys } from './build/unknownKeys.js';
import { queryProblems } from './dslKeys.js';
import { getErrorMessage } from './errors.js';

// violations-suppress-start: react/no-raw-button test stand-in; dsl-renderer cannot import dsl-ui's Button
function Probe({ ctx }: RegistryRenderProps) {
	const [result, setResult] = React.useState<string>('(none)');
	const read = ctx['readRun'] as ((payload?: unknown) => Promise<unknown>) | undefined;
	return (
		<div>
			<button onClick={() => void read?.({ runId: 'r 1' }).then(r => setResult(JSON.stringify(r)), (e: unknown) => setResult(`rejected: ${getErrorMessage(e)}`))}>read</button>
			<button onClick={() => void read?.({ runId: 'r1', probe: 'all' }).then(r => setResult(JSON.stringify(r)), (e: unknown) => setResult(`rejected: ${getErrorMessage(e)}`))}>read-probe</button>
			<button onClick={() => void read?.({}).then(r => setResult(JSON.stringify(r)), (e: unknown) => setResult(`rejected: ${getErrorMessage(e)}`))}>read-empty</button>
			<span data-testid="result">{result}</span>
		</div>
	);
}
// violations-suppress-end

const registry = createRegistry([{ name: 'Probe', category: 'atomic', tags: [], render: props => <Probe {...props} /> } as ComponentRegistryEntry]);

const PAGE = (head: string) => `
${head}
$type: Probe
`;

function renderPage(yaml: string, fetcher: ReturnType<typeof vi.fn>) {
	return render(
		<MemoryRouter>
			<GenericPageRunner yamlText={yaml} registry={registry} fetcher={fetcher as never} brainRegistry={{}} />
		</MemoryRouter>
	);
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe('$queries', () => {
	it('a query is read through ctx like an action: GET, placeholders filled and encoded, no body', async () => {
		const fetcher = vi.fn(async () => ({ ok: true, status: 'done' }));
		renderPage(PAGE('$queries:\n  readRun:\n    url: "GET /api/runs/{runId}"\n'), fetcher);
		fireEvent.click(screen.getByText('read'));
		await waitFor(() => expect(screen.getByTestId('result').textContent).toBe('{"ok":true,"status":"done"}'));
		expect(fetcher).toHaveBeenCalledTimes(1);
		const [url, , body] = fetcher.mock.calls[0] as unknown as [string, unknown, unknown];
		expect(url).toBe('GET /api/runs/r%201');
		expect(body).toBeUndefined();
	});

	it('an optional query value is sent when given and dropped when absent, and never repeated in the body', async () => {
		const fetcher = vi.fn(async () => ({ ok: true }));
		renderPage(PAGE('$queries:\n  readRun:\n    url: "GET /api/runs/{runId}?probe={probe?}"\n'), fetcher);
		fireEvent.click(screen.getByText('read-probe'));
		fireEvent.click(screen.getByText('read'));
		await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
		const calls = fetcher.mock.calls as unknown as Array<[string, unknown, unknown]>;
		expect(calls.map(call => call[0]).sort()).toEqual(['GET /api/runs/r%201', 'GET /api/runs/r1?probe=all']);
		expect(calls.map(call => call[2])).toEqual([undefined, undefined]);
	});

	it('a query is also written as the bare url string', async () => {
		const fetcher = vi.fn(async () => ({ ok: true }));
		renderPage(PAGE('$queries:\n  readRun: "GET /api/runs/{runId}"\n'), fetcher);
		fireEvent.click(screen.getByText('read'));
		await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
	});

	it('a missing placeholder fails before any request (strict, a query has no lenient mode)', async () => {
		const fetcher = vi.fn(async () => ({ ok: true }));
		renderPage(PAGE('$queries:\n  readRun:\n    url: "GET /api/runs/{runId}"\n'), fetcher);
		fireEvent.click(screen.getByText('read-empty'));
		await waitFor(() => expect(screen.getByTestId('result').textContent).toMatch(/^rejected: /));
		expect(fetcher).not.toHaveBeenCalled();
	});

	it('a failed query rejects to its caller and raises no notification of its own', async () => {
		const fetcher = vi.fn(async () => {
			throw new Error('boom');
		});
		renderPage(PAGE('$queries:\n  readRun:\n    url: "GET /api/runs/{runId}"\n'), fetcher);
		fireEvent.click(screen.getByText('read'));
		await waitFor(() => expect(screen.getByTestId('result').textContent).toBe('rejected: boom'));
		expect(screen.queryByRole('alert')).toBeNull();
	});

	// The caller consumes the rejection (a 404 can be a normal "not found" state): console warning, not an error.
	it('a failed query is logged as a warning, a failed action stays an error', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const fetcher = vi.fn(async () => {
			throw new Error('missing');
		});
		renderPage(PAGE('$queries:\n  readRun:\n    url: "GET /api/runs/{runId}"\n'), fetcher);
		fireEvent.click(screen.getByText('read'));
		await waitFor(() => expect(screen.getByTestId('result').textContent).toBe('rejected: missing'));
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('query "readRun" failed: missing'));
		expect(error.mock.calls.some(c => String(c[0]).includes('"readRun" failed'))).toBe(false);
	});

	it('the same query can run twice at once (latest answer wins in the caller, not a dropped call)', async () => {
		let release: () => void = () => undefined;
		const gate = new Promise<void>(resolve => {
			release = resolve;
		});
		const fetcher = vi.fn(async () => {
			await gate;
			return { ok: true };
		});
		renderPage(PAGE('$queries:\n  readRun:\n    url: "GET /api/runs/{runId}"\n'), fetcher);
		fireEvent.click(screen.getByText('read'));
		fireEvent.click(screen.getByText('read'));
		await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
		release();
	});

	it('a query named like an action is refused, naming both', () => {
		const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const fetcher = vi.fn(async () => ({}));
		expect(() =>
			renderPage(PAGE('$actions:\n  readRun:\n    url: "POST /api/x"\n$queries:\n  readRun:\n    url: "GET /api/runs/{runId}"\n'), fetcher)
		).toThrow(/readRun.*\$actions.*\$queries|\$queries.*\$actions.*readRun/s);
		spy.mockRestore();
	});
});

describe('queryProblems', () => {
	it('accepts a GET url, as a string or as { url }', () => {
		expect(queryProblems('q', 'GET /api/x')).toEqual([]);
		expect(queryProblems('q', { url: 'GET /api/x/{id}' })).toEqual([]);
	});

	it('refuses a write verb and says to use $actions', () => {
		const [problem] = queryProblems('q', 'POST /api/x');
		expect(problem?.code).toBe('query-not-get');
		expect(problem?.message).toContain('$actions');
	});

	it('refuses a url without a verb', () => {
		expect(queryProblems('q', '/api/x')[0]?.code).toBe('query-not-get');
	});

	it('refuses every action key (a read never confirms, notifies or reloads)', () => {
		const problems = queryProblems('q', { url: 'GET /x', confirm: 'sure', successMessage: 'ok', reloadSources: true });
		expect(problems.map(p => p.code)).toEqual(['unknown-query-key', 'unknown-query-key', 'unknown-query-key']);
		expect(problems[0]?.message).toContain('$actions');
	});

	it('refuses an entry with no url', () => {
		expect(queryProblems('q', {})[0]?.code).toBe('query-without-url');
	});
});

describe('findUnknownKeys on $queries', () => {
	const manifest = { Probe: { knownKeys: [] as string[] } };

	it('does not treat $queries as a component key, and reports a write verb', () => {
		const diagnostics = findUnknownKeys({ $type: 'Probe', $queries: { q: 'DELETE /api/x' } } as never, manifest as never);
		expect(diagnostics.map(d => d.code)).toEqual(['query-not-get']);
		expect(diagnostics[0]?.nodePath).toBe('$queries.q');
	});

	it('is clean for a valid query', () => {
		expect(findUnknownKeys({ $type: 'Probe', $queries: { q: 'GET /api/x' } } as never, manifest as never)).toEqual([]);
	});
});
