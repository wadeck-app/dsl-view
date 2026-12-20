import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import React from 'react';

import type { ComponentRegistryEntry, RegistryRenderProps } from './ComponentRegistry.js';
import { createRegistry } from './ComponentRegistry.js';
import { fakeHost } from './fakeHost.testkit.js';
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
			<GenericPageRunner yamlText={yaml} registry={registry} {...fakeHost(fetcher as never)} />
		</MemoryRouter>
	);
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe('$queries', () => {
	it('a query is read through ctx like an action: GET, placeholders filled and encoded, no body', async () => {
		const fetcher = vi.fn(async () => ({ ok: true, status: 'done' }));
		renderPage(PAGE('$queries:\n  readRun:\n    $type: get\n    url: "GET /api/runs/{runId}"\n'), fetcher);
		fireEvent.click(screen.getByText('read'));
		await waitFor(() => expect(screen.getByTestId('result').textContent).toBe('{"ok":true,"status":"done"}'));
		expect(fetcher).toHaveBeenCalledTimes(1);
		const [url, , body] = fetcher.mock.calls[0] as unknown as [string, unknown, unknown];
		expect(url).toBe('GET /api/runs/r%201');
		expect(body).toBeUndefined();
	});

	it('a missing placeholder fails before any request (strict, a query has no lenient mode)', async () => {
		const fetcher = vi.fn(async () => ({ ok: true }));
		renderPage(PAGE('$queries:\n  readRun:\n    $type: get\n    url: "GET /api/runs/{runId}"\n'), fetcher);
		fireEvent.click(screen.getByText('read-empty'));
		await waitFor(() => expect(screen.getByTestId('result').textContent).toMatch(/^rejected: /));
		expect(fetcher).not.toHaveBeenCalled();
	});

	it('a failed query rejects to its caller and raises no notification of its own', async () => {
		const fetcher = vi.fn(async () => {
			throw new Error('boom');
		});
		renderPage(PAGE('$queries:\n  readRun:\n    $type: get\n    url: "GET /api/runs/{runId}"\n'), fetcher);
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
		renderPage(PAGE('$queries:\n  readRun:\n    $type: get\n    url: "GET /api/runs/{runId}"\n'), fetcher);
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
		renderPage(PAGE('$queries:\n  readRun:\n    $type: get\n    url: "GET /api/runs/{runId}"\n'), fetcher);
		fireEvent.click(screen.getByText('read'));
		fireEvent.click(screen.getByText('read'));
		await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
		release();
	});

	it('a query named like an action is refused, naming both', () => {
		const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const fetcher = vi.fn(async () => ({}));
		expect(() =>
			renderPage(PAGE('$actions:\n  readRun:\n    $type: http\n    url: "POST /api/x"\n$queries:\n  readRun:\n    $type: get\n    url: "GET /api/runs/{runId}"\n'), fetcher)
		).toThrow(/readRun.*\$actions.*\$queries|\$queries.*\$actions.*readRun/s);
		spy.mockRestore();
	});
});

describe('queryProblems on typed entries', () => {
	// `get` reads (keys: url), `http` writes.
	const types = fakeHost(vi.fn()).actionTypes;

	it('accepts a read type with its own keys', () => {
		expect(queryProblems('q', { $type: 'get', url: 'GET /api/x/{id}' }, types)).toEqual([]);
	});

	it('refuses a write type and says to use $actions', () => {
		const [problem] = queryProblems('q', { $type: 'http', url: 'POST /api/x' }, types);
		expect(problem?.code).toBe('query-type-not-read');
		expect(problem?.message).toContain('$actions');
	});

	it('refuses every action key (a read never confirms, notifies or reloads), one problem per key', () => {
		const problems = queryProblems('q', { $type: 'get', url: 'GET /x', confirm: 'sure', successMessage: 'ok', reloadSources: true }, types);
		expect(problems.map(p => p.code)).toEqual(['unknown-query-key', 'unknown-query-key', 'unknown-query-key']);
		expect(problems.map(p => p.message.match(/unknown key "(\w+)"/)?.[1])).toEqual(['confirm', 'successMessage', 'reloadSources']);
		expect(problems[0]?.message).toContain('Keys: $type, url, strictParams, omitUrlParamsFromBody');
	});
});

describe('findUnknownKeys on $queries', () => {
	const manifest = { Probe: { knownKeys: [] as string[] } };
	const actionTypes = fakeHost(vi.fn()).actionTypes;

	it('does not treat $queries as a component key, and reports a write type', () => {
		const diagnostics = findUnknownKeys({ $type: 'Probe', $queries: { q: { $type: 'http', url: 'POST /api/x' } } } as never, manifest as never, { actionTypes } as never);
		expect(diagnostics.map(d => d.code)).toEqual(['query-type-not-read']);
		expect(diagnostics[0]?.nodePath).toBe('$queries.q');
	});

	it('is clean for a valid query', () => {
		expect(findUnknownKeys({ $type: 'Probe', $queries: { q: { $type: 'get', url: 'GET /api/x' } } } as never, manifest as never, { actionTypes } as never)).toEqual([]);
	});
});
