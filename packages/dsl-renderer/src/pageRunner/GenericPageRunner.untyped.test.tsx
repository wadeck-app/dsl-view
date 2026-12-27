import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React, { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import type { ComponentRegistryEntry } from '../ComponentRegistry.js';
import { createRegistry } from '../ComponentRegistry.js';
import { getErrorMessage } from '../errors.js';
import { fakeHost } from '../fakeHost.testkit.js';
import { GenericPageRunner } from './GenericPageRunner.js';
import { NotifierProvider } from '../feedback/notifier.js';
import { useQuery } from '../useQuery.js';

// The untyped url form was removed (`name: GET /x`, `{ url }` without `$type`) and so was `$brains`. Each is a LOUD error at run time: the entry does
// nothing else, the page around it keeps working. A url-less untyped `$actions` entry (page state) stays valid.

// violations-suppress-start: react/no-raw-button test stand-ins for registry entries; dsl-renderer cannot import dsl-ui's Button
// Stand-in for a form / table / batch bar: calls the named handler (awaited, outcome shown), ctx.onAction (row) and ctx.onBatchAction like DataTable.
const ProbeEntry: ComponentRegistryEntry = {
	name: 'Probe',
	category: 'atomic',
	tags: [],
	render: ({ node, ctx }) => {
		const target = node['target'] as string;
		const handler = ctx[target] as ((payload?: Record<string, unknown>) => Promise<unknown>) | undefined;
		const onAction = ctx['onAction'] as (action: string, row: Record<string, unknown>) => void;
		const onBatchAction = ctx['onBatchAction'] as (action: string, rows: Record<string, unknown>[]) => void;
		const [outcome, setOutcome] = useState('none');
		return (
			<div>
				<button
					onClick={() =>
						void handler?.({ id: 'p1' }).then(
							value => setOutcome(`resolved:${JSON.stringify(value ?? null)}`),
							(error: unknown) => setOutcome(`rejected:${getErrorMessage(error)}`)
						)
					}
				>
					call
				</button>
				<button onClick={() => onAction(target, { id: 'e1' })}>row</button>
				<button onClick={() => void (ctx['close'] as (() => Promise<unknown>) | undefined)?.()}>close</button>
				<button onClick={() => onBatchAction(target, [{ id: 'e1' }])}>batch</button>
				<span data-testid="outcome">{outcome}</span>
				<span data-testid="sourceErrors">{JSON.stringify(ctx['$sourceErrors'] ?? null)}</span>
				<span data-testid="actionError">{JSON.stringify(ctx['$actionError'] ?? null)}</span>
				<span data-testid="stored">{JSON.stringify(ctx['stored'] ?? null)}</span>
				<span data-testid="jobs">{JSON.stringify((ctx['jobs'] as unknown) ?? null)}</span>
			</div>
		);
	},
};
// violations-suppress-end

function QueryView({ node, ctx }: { node: Record<string, unknown>; ctx: Record<string, unknown> }) {
	const state = useQuery(ctx[node['target'] as string] as (() => Promise<unknown>) | undefined, {});
	return <span data-testid="query">{JSON.stringify({ data: state.data ?? null, error: state.error ?? null, loading: state.loading })}</span>;
}
const QueryProbeEntry: ComponentRegistryEntry = { name: 'QueryProbe', category: 'atomic', tags: [], render: props => <QueryView node={props.node} ctx={props.ctx} /> };

const registry = createRegistry([ProbeEntry, QueryProbeEntry]);

type OnActionError = (error: Error, info: { action: string; kind: string }) => void;

function renderPage(yaml: string, options: { onActionError?: OnActionError } = {}) {
	const fetcher = vi.fn().mockResolvedValue({ n: 1 });
	const host = fakeHost(fetcher);
	const notify = vi.fn();
	render(
		<MemoryRouter>
			<NotifierProvider notify={notify}>
				<GenericPageRunner yamlText={yaml} registry={registry} sourceTypes={host.sourceTypes} actionTypes={host.actionTypes} onActionError={options.onActionError} />
			</NotifierProvider>
		</MemoryRouter>
	);
	return { fetcher, notify };
}

const SOURCE_MESSAGE = (url: string) =>
	`[$sources.jobs] untyped source (url "${url}"): the untyped url form was removed. Write \`$type: http\` (or the source type your host registers) on the entry.`;
const ACTION_MESSAGE =
	'[$actions.save] untyped action with a url ("POST /api/save"): the untyped http path was removed. Write `$type: http` (or the action type your host registers) on the entry. ' +
	'Only an action without a url (`resultKey`, `clear`: page state) stays untyped.';
const QUERY_MESSAGE = '[$queries.look] untyped query (url "GET /api/look"): the untyped url form was removed. Write `$type: get` (or the read type your host registers) on the entry.';

describe('an untyped $sources entry', () => {
	it.each([
		['string form', '  jobs: GET /api/jobs\n'],
		['{ url } form', '  jobs:\n    url: GET /api/jobs\n'],
	])('(%s) is never fetched, holds the message in $sourceErrors, notifies once and logs a dev error; a typed neighbour still loads', async (_label, entry) => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { fetcher, notify } = renderPage(`$sources:\n${entry}  ok:\n    $type: http\n    url: GET /api/ok\n$type: Probe\ntarget: none\n`);

		await waitFor(() => expect(screen.getByTestId('sourceErrors').textContent).toContain('untyped source'));
		expect(JSON.parse(screen.getByTestId('sourceErrors').textContent!)).toStrictEqual({ jobs: { message: SOURCE_MESSAGE('GET /api/jobs') } });
		// The typed neighbour is read (once), the untyped url never reaches the fetcher.
		await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
		expect(fetcher.mock.calls[0]![0]).toBe('GET /api/ok');
		expect(fetcher.mock.calls.some(call => String(call[0]).includes('/api/jobs'))).toBe(false);
		const raised = notify.mock.calls.map(call => call[0] as { kind: string; message: string }).filter(n => n.message.includes('untyped source'));
		expect(raised).toHaveLength(1);
		expect(raised[0]).toMatchObject({ kind: 'error' });
		expect(raised[0]!.message).toContain(SOURCE_MESSAGE('GET /api/jobs'));
		const logged = error.mock.calls.map(call => String(call[0])).filter(message => message.includes('[GenericPageRunner] [$sources.jobs] untyped source'));
		expect(logged).toHaveLength(1);
	});

	it('an entry with no url at all says so without a url', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		renderPage('$sources:\n  jobs:\n    poll: 5s\n$type: Probe\ntarget: none\n');
		await waitFor(() => expect(JSON.parse(screen.getByTestId('sourceErrors').textContent!)).toStrictEqual({
			jobs: { message: '[$sources.jobs] untyped source: the untyped url form was removed. Write `$type: http` (or the source type your host registers) on the entry.' },
		}));
	});
});

describe('an untyped $actions entry with a url', () => {
	const PAGE = (entry: string) => `$actions:\n  save:\n${entry}$type: Probe\ntarget: save\n`;

	it.each([
		['string form', '$actions:\n  save: "POST /api/save"\n$type: Probe\ntarget: save\n'],
		['{ url } form with confirm', PAGE('    url: "POST /api/save"\n    confirm: Sure?\n')],
	])('(%s) called from a button rejects with the message, is notified, sets $actionError and never reaches the fetcher or the confirm question', async (label, yaml) => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
		const { fetcher, notify } = renderPage(yaml);

		fireEvent.click(screen.getByText('call'));

		await waitFor(() => expect(screen.getByTestId('outcome').textContent).toBe(`rejected:${ACTION_MESSAGE}`));
		expect(notify).toHaveBeenCalledWith({ kind: 'error', message: ACTION_MESSAGE, status: undefined, action: 'save' });
		expect(JSON.parse(screen.getByTestId('actionError').textContent!)).toStrictEqual({ save: ACTION_MESSAGE });
		expect(error.mock.calls.map(call => String(call[0]))).toContain(`[GenericPageRunner] action "save" failed: ${ACTION_MESSAGE}`);
		// Said at mount too (a dev error), once per entry.
		expect(error.mock.calls.map(call => String(call[0])).filter(message => message === `[GenericPageRunner] ${ACTION_MESSAGE}`)).toHaveLength(1);
		expect(fetcher).not.toHaveBeenCalled();
		expect(confirm, label).not.toHaveBeenCalled();
	});

	it.each([
		['row', 'row'],
		['batch', 'batch'],
	])('a %s action of such an entry reports it to onActionError with the right kind, and still never calls the fetcher', async (kind, button) => {
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const onActionError = vi.fn();
		const { fetcher, notify } = renderPage(PAGE('    url: "POST /api/save"\n'), { onActionError });

		fireEvent.click(screen.getByText(button));

		await waitFor(() => expect(onActionError).toHaveBeenCalledTimes(1));
		const [failure, info] = onActionError.mock.calls[0] as [Error, { action: string; kind: string }];
		expect(failure.message).toBe(ACTION_MESSAGE);
		expect(info).toStrictEqual({ action: 'save', kind });
		expect(notify).toHaveBeenCalledWith({ kind: 'error', message: ACTION_MESSAGE, status: undefined, action: 'save' });
		expect(fetcher).not.toHaveBeenCalled();
	});
});

describe('an untyped $queries entry', () => {
	it('rejects with the message when called, useQuery shows it as its error, and the fetcher is never reached', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { fetcher } = renderPage('$queries:\n  look: GET /api/look\n$type: QueryProbe\ntarget: look\n');

		await waitFor(() => expect(JSON.parse(screen.getByTestId('query').textContent!)).toStrictEqual({ data: null, error: QUERY_MESSAGE, loading: false }));
		expect(fetcher).not.toHaveBeenCalled();
		// An untyped query is an authoring error, always logged as an error (a typed query's failure is only a warning).
		expect(error.mock.calls.map(call => String(call[0]))).toContain(`[GenericPageRunner] query "look" failed: ${QUERY_MESSAGE}`);
		expect(error.mock.calls.map(call => String(call[0])).filter(message => message === `[GenericPageRunner] ${QUERY_MESSAGE}`)).toHaveLength(1);
	});

	it('the { url } object form is the same error, and a handler call rejects', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { fetcher } = renderPage('$queries:\n  look:\n    url: GET /api/look\n$type: Probe\ntarget: look\n');

		fireEvent.click(screen.getByText('call'));

		await waitFor(() => expect(screen.getByTestId('outcome').textContent).toBe(`rejected:${QUERY_MESSAGE}`));
		expect(fetcher).not.toHaveBeenCalled();
	});
});

describe('an untyped $actions entry without a url (page state) stays valid', () => {
	const PAGE = '$actions:\n  open:\n    resultKey: stored\n  close:\n    resultKey: stored\n    clear: true\n$type: Probe\ntarget: open\n';

	it('a handler call stores the payload under resultKey with no error, no dev error and no request', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { fetcher, notify } = renderPage(PAGE);

		fireEvent.click(screen.getByText('call'));

		await waitFor(() => expect(screen.getByTestId('stored').textContent).toBe('{"id":"p1"}'));
		expect(screen.getByTestId('outcome').textContent).toBe('resolved:{"id":"p1"}');
		expect(JSON.parse(screen.getByTestId('actionError').textContent!)).toStrictEqual({});
		expect(error).not.toHaveBeenCalled();
		expect(notify).not.toHaveBeenCalled();
		expect(fetcher).not.toHaveBeenCalled();
	});

	it('a row action stores the clicked row under its resultKey', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { fetcher } = renderPage(PAGE);

		fireEvent.click(screen.getByText('row'));
		await waitFor(() => expect(screen.getByTestId('stored').textContent).toBe('{"id":"e1"}'));
		expect(JSON.parse(screen.getByTestId('actionError').textContent!)).toStrictEqual({});
		expect(fetcher).not.toHaveBeenCalled();
	});

	it('`clear: true` removes what an opening action stored', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		renderPage(PAGE);
		fireEvent.click(screen.getByText('row'));
		await waitFor(() => expect(screen.getByTestId('stored').textContent).toBe('{"id":"e1"}'));

		fireEvent.click(screen.getByText('close'));

		await waitFor(() => expect(screen.getByTestId('stored').textContent).toBe('null'));
		expect(JSON.parse(screen.getByTestId('actionError').textContent!)).toStrictEqual({});
	});
});

describe('$brains', () => {
	it.each([
		['a map', '$brains:\n  save:\n    $brain: $brains.$http.post\n    url: POST /x\n'],
		['null', '$brains:\n'],
	])('with %s the render throws the removed message, naming the replacements', (_label, brains) => {
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const attempt = () =>
			render(
				<MemoryRouter>
					<GenericPageRunner yamlText={`${brains}$type: Probe\ntarget: none\n`} registry={registry} />
				</MemoryRouter>
			);
		expect(attempt).toThrow('[GenericPageRunner] [$brains] `$brains` was removed.');
		expect(attempt).toThrow('`bind:`');
		expect(attempt).toThrow('`$type: navigate`');
		expect(attempt).toThrow('`reloadSources`');
	});
});

describe('reloadSources naming a source the page does not have', () => {
	it('warns with the missing name and the sources of the page, and still reloads the ones that exist', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const yaml = [
			'$sources:',
			'  jobs:',
			'    $type: http',
			'    url: GET /api/jobs',
			'$actions:',
			'  save:',
			'    $type: http',
			'    url: POST /api/save',
			'    reloadSources: [missing, jobs]',
			'$type: Probe',
			'target: save',
			'',
		].join('\n');
		const { fetcher } = renderPage(yaml);
		await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));

		fireEvent.click(screen.getByText('call'));

		await waitFor(() => expect(warn).toHaveBeenCalledWith('[GenericPageRunner] reloadSources names "missing", which is not a source of this page. Sources: jobs.'));
		// save + the second read of `jobs`.
		await waitFor(() => expect(fetcher.mock.calls.filter(call => String(call[0]).startsWith('GET /api/jobs'))).toHaveLength(2));
	});

	it('says there is no $sources when the page declares none', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		renderPage('$actions:\n  save:\n    $type: http\n    url: POST /api/save\n    reloadSources: [jobs]\n$type: Probe\ntarget: save\n');

		fireEvent.click(screen.getByText('call'));

		await waitFor(() => expect(warn).toHaveBeenCalledWith('[GenericPageRunner] reloadSources names "jobs", which is not a source of this page. Sources: (no $sources).'));
	});
});
