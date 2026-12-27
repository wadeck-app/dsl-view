import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import React from 'react';

import type { ComponentRegistryEntry, RegistryRenderProps } from '../ComponentRegistry.js';
import { createRegistry } from '../ComponentRegistry.js';
import type { ActionCall, ActionType, ActionTypes } from '../hostTypes/actionTypes.js';
import { GenericPageRunner } from './GenericPageRunner.js';
import { findUnknownKeys } from '../build/unknownKeys.js';
import { queryProblems } from '../validation/dslKeys.js';
import { getErrorMessage } from '../errors.js';

// violations-suppress-start: react/no-raw-button test stand-in; dsl-renderer cannot import dsl-ui's Button
function Probe({ ctx }: RegistryRenderProps) {
	const [result, setResult] = React.useState<string>('(none)');
	const [results, setResults] = React.useState<string[]>([]);
	const read = ctx['readRun'] as ((payload?: unknown) => Promise<unknown>) | undefined;
	return (
		<div>
			<button onClick={() => void read?.({ runId: 'r 1' }).then(r => { setResult(JSON.stringify(r)); setResults(previous => [...previous, JSON.stringify(r)]); }, (e: unknown) => setResult(`rejected: ${getErrorMessage(e)}`))}>read</button>
			<button onClick={() => void read?.({ runId: 'r1', probe: 'all' }).then(r => setResult(JSON.stringify(r)), (e: unknown) => setResult(`rejected: ${getErrorMessage(e)}`))}>read-probe</button>
			<button onClick={() => void read?.({}).then(r => setResult(JSON.stringify(r)), (e: unknown) => setResult(`rejected: ${getErrorMessage(e)}`))}>read-empty</button>
			<span data-testid="result">{result}</span>
			<span data-testid="results">{JSON.stringify(results)}</span>
		</div>
	);
}
// violations-suppress-end

const registry = createRegistry([{ name: 'Probe', category: 'atomic', tags: [], render: props => <Probe {...props} /> } as ComponentRegistryEntry]);

const PAGE = (head: string) => `
${head}
$type: Probe
`;

interface Recorded {
	spec: Readonly<Record<string, unknown>>;
	call: ActionCall;
}

// A read type the test drives: every call is recorded with what the renderer handed over, the answer comes from `answer`.
function readType(answer: (recorded: Recorded) => Promise<unknown> = async () => ({ ok: true }), specKeys: string[] = ['url']): { type: ActionType; calls: Recorded[] } {
	const calls: Recorded[] = [];
	const type: ActionType = {
		specKeys,
		access: 'read',
		validate: () => [],
		typeOf: () => ({}),
		execute: async (spec, call) => {
			const recorded = { spec, call };
			calls.push(recorded);
			return answer(recorded);
		},
	};
	return { type, calls };
}

function renderPage(yaml: string, actionTypes: ActionTypes, entry = '/') {
	return render(
		<MemoryRouter initialEntries={[entry]}>
			<GenericPageRunner yamlText={yaml} registry={registry} actionTypes={actionTypes} />
		</MemoryRouter>
	);
}

afterEach(() => {
	vi.restoreAllMocks();
});

const QUERY = PAGE('$queries:\n  readRun:\n    $type: get\n    url: "GET /api/runs/{runId}"\n');

describe('$queries', () => {
	it('a query is read through ctx like an action: the type gets the raw ingredients of the call (kind, name, payload as body, route, query string)', async () => {
		const { type, calls } = readType(async () => ({ ok: true, status: 'done' }));
		renderPage(QUERY, { get: type }, '/runs/7?tab=logs');
		fireEvent.click(screen.getByText('read'));
		await waitFor(() => expect(screen.getByTestId('result').textContent).toBe('{"ok":true,"status":"done"}'));
		expect(calls).toHaveLength(1);
		// The engine adds internal markers to a merged query: only what the page wrote is asserted.
		expect(calls[0]!.spec).toMatchObject({ $type: 'get', url: 'GET /api/runs/{runId}' });
		expect(calls[0]!.call.kind).toBe('named');
		expect(calls[0]!.call.name).toBe('readRun');
		// The payload is handed as-is: filling the url and encoding it belong to the type.
		expect(calls[0]!.call.body).toStrictEqual({ runId: 'r 1' });
		expect(calls[0]!.call.routeParams).toStrictEqual({});
		expect(calls[0]!.call.searchParams?.get('tab')).toBe('logs');
	});

	it('a query called without a payload gets no body', async () => {
		const { type, calls } = readType();
		renderPage(QUERY, { get: type });
		fireEvent.click(screen.getByText('read-empty'));
		await waitFor(() => expect(calls).toHaveLength(1));
		expect(calls[0]!.call.body).toBeUndefined();
	});

	it('a query the type refuses (a missing value) rejects to its caller with the type message', async () => {
		const { type } = readType(async () => {
			throw new Error('[readRun] URL placeholder {runId} has no value');
		});
		renderPage(QUERY, { get: type });
		fireEvent.click(screen.getByText('read-empty'));
		await waitFor(() => expect(screen.getByTestId('result').textContent).toBe('rejected: [readRun] URL placeholder {runId} has no value'));
	});

	it('a failed query rejects to its caller and raises no notification of its own', async () => {
		const { type } = readType(async () => {
			throw new Error('boom');
		});
		renderPage(QUERY, { get: type });
		fireEvent.click(screen.getByText('read'));
		await waitFor(() => expect(screen.getByTestId('result').textContent).toBe('rejected: boom'));
		expect(screen.queryByRole('alert')).toBeNull();
	});

	// The caller consumes the rejection (a 404 can be a normal "not found" state): console warning, not an error.
	it('a failed query is logged as a warning, a failed action stays an error', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { type } = readType(async () => {
			throw new Error('missing');
		});
		renderPage(QUERY, { get: type });
		fireEvent.click(screen.getByText('read'));
		await waitFor(() => expect(screen.getByTestId('result').textContent).toBe('rejected: missing'));
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('query "readRun" failed: missing'));
		expect(error.mock.calls.some(c => String(c[0]).includes('"readRun" failed'))).toBe(false);
	});

	// The engine marks a merged query internally (isQuery): the authoring check must not report that marker as an unknown key of the type.
	it('a valid typed query raises no authoring error in the console', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { type } = readType();
		renderPage(QUERY, { get: type });
		await waitFor(() => expect(screen.getByText('read')).toBeTruthy());
		expect(error.mock.calls.map(c => String(c[0]))).toEqual([]);
	});

	it('the same query can run twice at once: neither call is dropped and each caller gets its own answer', async () => {
		const releases: Array<(value: unknown) => void> = [];
		const { type, calls } = readType(() => new Promise(resolve => releases.push(resolve)));
		renderPage(QUERY, { get: type });
		fireEvent.click(screen.getByText('read'));
		fireEvent.click(screen.getByText('read'));
		await waitFor(() => expect(calls).toHaveLength(2));
		// The second call answers first: results arrive in that order, each one its own.
		await act(async () => {
			releases[1]!({ answer: 'second' });
		});
		await act(async () => {
			releases[0]!({ answer: 'first' });
		});
		await waitFor(() => expect(JSON.parse(screen.getByTestId('results').textContent ?? '[]')).toStrictEqual(['{"answer":"second"}', '{"answer":"first"}']));
	});

	it('a query named like an action is refused, naming both', () => {
		const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { type } = readType();
		expect(() =>
			renderPage(PAGE('$actions:\n  readRun:\n    $type: http\n    url: "POST /api/x"\n$queries:\n  readRun:\n    $type: get\n    url: "GET /api/runs/{runId}"\n'), { get: type, http: { ...type, access: 'write' } })
		).toThrow(/readRun.*\$actions.*\$queries|\$queries.*\$actions.*readRun/s);
		spy.mockRestore();
	});
});

describe('queryProblems on typed entries', () => {
	// A read type reads, a write type writes: the check depends on `access`, not on a host's grammar.
	const read = readType(async () => ({}), ['url', 'poll']).type;
	const write: ActionType = { ...read, access: 'write', specKeys: ['url'] };
	const types: ActionTypes = { get: read, http: write };

	it('accepts a read type with its own keys', () => {
		expect(queryProblems('q', { $type: 'get', url: 'GET /api/x/{id}' }, types)).toEqual([]);
	});

	it('refuses a write type and says to use $actions', () => {
		const [problem] = queryProblems('q', { $type: 'http', url: 'POST /api/x' }, types);
		expect(problem?.code).toBe('query-type-not-read');
		expect(problem?.message).toContain('$actions');
	});

	it('refuses every action key (a read never confirms, notifies or reloads), one problem per key, and lists the keys of the type', () => {
		const problems = queryProblems('q', { $type: 'get', url: 'GET /x', confirm: 'sure', successMessage: 'ok', reloadSources: true }, types);
		expect(problems.map(p => p.code)).toEqual(['unknown-query-key', 'unknown-query-key', 'unknown-query-key']);
		expect(problems.map(p => p.message.match(/unknown key "(\w+)"/)?.[1])).toEqual(['confirm', 'successMessage', 'reloadSources']);
		expect(problems[0]?.message).toContain(`Keys: ${['$type', ...read.specKeys].join(', ')}`);
	});
});

describe('findUnknownKeys on $queries', () => {
	const manifest = { Probe: { knownKeys: [] as string[] } };
	const actionTypes: ActionTypes = { get: readType().type, http: { ...readType().type, access: 'write' } };

	it('does not treat $queries as a component key, and reports a write type', () => {
		const diagnostics = findUnknownKeys({ $type: 'Probe', $queries: { q: { $type: 'http', url: 'POST /api/x' } } } as never, manifest as never, { actionTypes } as never);
		expect(diagnostics.map(d => d.code)).toEqual(['query-type-not-read']);
		expect(diagnostics[0]?.nodePath).toBe('$queries.q');
	});

	it('is clean for a valid query', () => {
		expect(findUnknownKeys({ $type: 'Probe', $queries: { q: { $type: 'get', url: 'GET /api/x' } } } as never, manifest as never, { actionTypes } as never)).toEqual([]);
	});
});
