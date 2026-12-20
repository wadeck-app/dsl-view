import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import React from 'react';

import type { ComponentRegistryEntry, RegistryRenderProps } from './ComponentRegistry.js';
import { createRegistry } from './ComponentRegistry.js';
import { GenericPageRunner } from './GenericPageRunner.js';
import type { ActionRequestHook } from './index.js';
import { compileDslDocument } from './build/dslCompiler.js';
import { findUnknownKeys } from './build/unknownKeys.js';

// violations-suppress-start: react/no-raw-button test stand-in; dsl-renderer cannot import dsl-ui's Button
function Probe({ node, ctx }: RegistryRenderProps) {
	const [result, setResult] = React.useState<string>('(none)');
	const handler = ctx[node['handler'] as string] as ((body?: Record<string, unknown>) => Promise<unknown>) | undefined;
	const body = node['body'] as Record<string, unknown> | undefined;
	return (
		<div>
			<button onClick={() => void handler?.(body).then(r => setResult(JSON.stringify(r ?? null)), () => setResult('rejected'))}>form</button>
			<span data-testid="result">{result}</span>
			<span data-testid="sent">{JSON.stringify(ctx['sent'] ?? null)}</span>
		</div>
	);
}
// violations-suppress-end

const ProbeEntry: ComponentRegistryEntry = { name: 'Probe', category: 'atomic', tags: [], render: props => <Probe {...props} /> };
const registry = createRegistry([ProbeEntry]);

function renderPage(yaml: string, props: { beforeRequest?: ActionRequestHook; hostActionKeys?: readonly string[]; fetcher?: ReturnType<typeof vi.fn>; entry?: string; routePath?: string } = {}) {
	const fetcher = props.fetcher ?? vi.fn(async () => ({ ok: 1 }));
	const runner = (
		<GenericPageRunner yamlText={yaml} registry={registry} fetcher={fetcher as never} brainRegistry={{}} beforeRequest={props.beforeRequest} hostActionKeys={props.hostActionKeys} />
	);
	render(
		<MemoryRouter initialEntries={[props.entry ?? '/']}>
			{props.routePath ? (
				<Routes>
					<Route path={props.routePath} element={runner} />
				</Routes>
			) : (
				runner
			)}
		</MemoryRouter>
	);
	return { fetcher };
}

const PAGE = (spec: string, body = '{id: "g1", name: "n"}') => `
$actions:
  save:
    url: "PUT /api/groups/{id}"
${spec}
$type: Probe
handler: save
body: ${body}
`;

afterEach(() => {
	vi.restoreAllMocks();
});

describe('beforeRequest hook on a named handler', () => {
	it('hands the hook the spec, name, untouched url template, route params, search params and plain body', async () => {
		const hook = vi.fn<ActionRequestHook>((_spec, context) => ({ url: 'PUT /x', body: context.body }));
		renderPage(PAGE('    successMessage: "ok"\n    shape: custom'), { beforeRequest: hook, entry: '/p/R1?q=Q1', routePath: '/p/:id' });
		fireEvent.click(screen.getByText('form'));
		await waitFor(() => expect(hook).toHaveBeenCalledTimes(1));
		const [spec, context] = hook.mock.calls[0]!;
		expect(spec).toMatchObject({ url: 'PUT /api/groups/{id}', successMessage: 'ok', shape: 'custom' });
		expect(context.name).toBe('save');
		expect(context.urlTemplate).toBe('PUT /api/groups/{id}');
		expect(context.routeParams).toStrictEqual({ id: 'R1' });
		expect(context.searchParams?.get('q')).toBe('Q1');
		expect(context.body).toStrictEqual({ id: 'g1', name: 'n' });
	});

	it('sends exactly the url and body the hook returned', async () => {
		const { fetcher } = renderPage(PAGE(''), { beforeRequest: () => ({ url: 'PATCH /api/shaped', body: { only: 1 } }) });
		fireEvent.click(screen.getByText('form'));
		await waitFor(() => expect(fetcher).toHaveBeenCalledWith('PATCH /api/shaped', undefined, { only: 1 }, undefined));
		expect(fetcher).toHaveBeenCalledTimes(1);
	});

	it('passes an undefined body when the form data is empty', async () => {
		const hook = vi.fn<ActionRequestHook>((_spec, context) => ({ url: 'POST /y', body: context.body }));
		const { fetcher } = renderPage(PAGE('', '{}'), { beforeRequest: hook });
		fireEvent.click(screen.getByText('form'));
		await waitFor(() => expect(fetcher).toHaveBeenCalledWith('POST /y', undefined, undefined, undefined));
		expect(hook.mock.calls[0]![1].body).toBeUndefined();
	});

	it('ignores strictParams and omitUrlParamsFromBody: no substitution, no failure on a missing placeholder, body not trimmed', async () => {
		const hook: ActionRequestHook = (_spec, context) => ({ url: context.urlTemplate, body: context.body });
		const { fetcher } = renderPage(PAGE('    strictParams: true\n    omitUrlParamsFromBody: true', '{name: "n"}'), { beforeRequest: hook });
		fireEvent.click(screen.getByText('form'));
		await waitFor(() => expect(fetcher).toHaveBeenCalledWith('PUT /api/groups/{id}', undefined, { name: 'n' }, undefined));
		expect(screen.getByTestId('result').textContent).toBe('{"ok":1}');
	});

	it('is called after the confirm and not at all when the confirm is declined', async () => {
		vi.spyOn(window, 'confirm').mockReturnValue(false);
		const hook = vi.fn<ActionRequestHook>(() => ({ url: 'POST /z', body: undefined }));
		const { fetcher } = renderPage(PAGE('    confirm: "Sure?"'), { beforeRequest: hook });
		fireEvent.click(screen.getByText('form'));
		await waitFor(() => expect(screen.getByTestId('result').textContent).toBe('null'));
		expect(hook).not.toHaveBeenCalled();
		expect(fetcher).not.toHaveBeenCalled();
	});

	it('stores the body the hook returned under requestKey', async () => {
		renderPage(PAGE('    requestKey: sent'), { beforeRequest: () => ({ url: 'POST /z', body: { shaped: true } }) });
		fireEvent.click(screen.getByText('form'));
		await waitFor(() => expect(screen.getByTestId('sent').textContent).toBe('{"shaped":true}'));
	});

	it('a hook that throws fails the action like a fetcher failure: no request, console error, notification, rejection', async () => {
		const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { fetcher } = renderPage(PAGE(''), {
			beforeRequest: () => {
				throw new Error('hook says no');
			},
		});
		fireEvent.click(screen.getByText('form'));
		await waitFor(() => expect(screen.getByTestId('result').textContent).toBe('rejected'));
		expect(fetcher).not.toHaveBeenCalled();
		expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('action "save" failed: hook says no'));
		expect((await screen.findByRole('alert')).textContent).toContain('hook says no');
	});

	it('without a hook the runner keeps its own substitution and body handling', async () => {
		const { fetcher } = renderPage(PAGE('    omitUrlParamsFromBody: true'));
		fireEvent.click(screen.getByText('form'));
		await waitFor(() => expect(fetcher).toHaveBeenCalledWith('PUT /api/groups/g1', undefined, { name: 'n' }, undefined));
	});
});

describe('hostActionKeys at runtime', () => {
	it('accepts a host key without the unknown-key error, still reports a typo, and lists the host key as known', () => {
		const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		renderPage(PAGE('    shape: custom\n    sucessMessage: typo'), { hostActionKeys: ['shape'] });
		const messages = consoleError.mock.calls.map(c => String(c[0])).filter(m => m.includes('unknown action key'));
		expect(messages).toHaveLength(1);
		expect(messages[0]).toContain('"sucessMessage"');
		expect(messages[0]).toMatch(/Known keys: .*omitUrlParamsFromBody, clear, shape$/);
	});

	it('without the prop the same key is reported', () => {
		const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		renderPage(PAGE('    shape: custom'));
		expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('unknown action key "shape"'));
	});
});

describe('hostActionKeys at compile time', () => {
	const manifest = { Label: { knownKeys: ['label'] } };
	const doc = (extra: Record<string, unknown>) => ({ $actions: { save: { url: 'POST /x', ...extra } }, $type: 'Label', label: 'x' });

	it('accepts a host key', () => {
		expect(findUnknownKeys(doc({ shape: 'custom' }), manifest, { hostActionKeys: ['shape'] })).toStrictEqual([]);
	});

	it('reports the host key without the option', () => {
		expect(findUnknownKeys(doc({ shape: 'custom' }), manifest).map(d => d.code)).toStrictEqual(['unknown-action-key']);
	});

	it('still reports a typo and lists host keys after the built-in ones', () => {
		const [diagnostic, ...rest] = findUnknownKeys(doc({ shape: 'custom', zzzzzzzz: 1 }), manifest, { hostActionKeys: ['shape', 'other'] });
		expect(rest).toStrictEqual([]);
		expect(diagnostic).toMatchObject({ severity: 'error', code: 'unknown-action-key' });
		expect(diagnostic!.message).toBe(
			'[$actions.save] unknown action key "zzzzzzzz" - it has no effect. Known keys: url, resultKey, requestKey, reloadSources, confirm, successMessage, errorPrefix, notify, notifyFailure, concurrent, strictParams, omitUrlParamsFromBody, clear, shape, other'
		);
	});

	it('compileDslDocument threads the option to the check', () => {
		const text = '$actions:\n  save:\n    url: POST /x\n    shape: custom\n$type: Label\nlabel: x\n';
		const compiled = compileDslDocument(text, manifest as never, { hostActionKeys: ['shape'] });
		expect(compiled.diagnostics.filter(d => d.code === 'unknown-action-key')).toStrictEqual([]);
		const without = compileDslDocument(text, manifest as never);
		expect(without.diagnostics.filter(d => d.code === 'unknown-action-key')).toHaveLength(1);
	});
});
