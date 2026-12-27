import { describe, expect, it } from 'vitest';

import { createRegistry } from '../ComponentRegistry.js';
import type { ActionTypeDescriptor } from '../hostTypes/actionTypes.js';
import type { SourceTypeDescriptor } from '../hostTypes/sourceTypes.js';
import { compileDslDocument } from './dslCompiler.js';
import { findUnknownKeys } from './unknownKeys.js';

// The untyped url form (`name: GET /x`, `{ url: ... }` without `$type`) and `$brains` were removed: each is a loud, static error.
// Lessons #4: the message AND what keeps working (typed entries, url-less page-state actions) are asserted.

const manifest = { Label: { knownKeys: ['label'] } };
const page = (sections: Record<string, unknown>) => ({ ...sections, $type: 'Label', label: 'x' });

const sourceTypes: Record<string, SourceTypeDescriptor> = {
	http: { specKeys: ['url'], validate: () => [], typeOf: () => ({ typeExpr: 'unknown' }) },
};
const actionTypes: Record<string, ActionTypeDescriptor> = {
	http: { specKeys: ['url'], access: 'write', validate: () => [], typeOf: () => ({}) },
	get: { specKeys: ['url'], access: 'read', validate: () => [], typeOf: () => ({}) },
};

const run = (sections: Record<string, unknown>) => findUnknownKeys(page(sections), manifest, { sourceTypes, actionTypes });

describe('untyped $sources entries', () => {
	it('the string form is an error that names the entry, its url and the fix', () => {
		const diagnostics = run({ $sources: { jobs: 'GET /api/jobs' } });
		expect(diagnostics).toStrictEqual([
			{
				severity: 'error',
				type: '$sources',
				nodePath: '$sources.jobs',
				code: 'untyped-source',
				message: '[$sources.jobs] untyped source (url "GET /api/jobs"): the untyped url form was removed. Write `$type: http` (or the source type your host registers) on the entry.',
			},
		]);
	});

	it('the { url } object form is the same error', () => {
		const [diagnostic, ...rest] = run({ $sources: { jobs: { url: 'GET /api/jobs', poll: '5s' } } });
		expect(rest).toStrictEqual([]);
		expect([diagnostic!.code, diagnostic!.severity, diagnostic!.nodePath]).toStrictEqual(['untyped-source', 'error', '$sources.jobs']);
		expect(diagnostic!.message).toContain('[$sources.jobs] untyped source (url "GET /api/jobs")');
		expect(diagnostic!.message).toContain('Write `$type: http`');
	});

	it('an object with no url is reported too, without a url in the message', () => {
		const [diagnostic, ...rest] = run({ $sources: { jobs: { poll: '5s' } } });
		expect(rest).toStrictEqual([]);
		expect(diagnostic!.code).toBe('untyped-source');
		expect(diagnostic!.message).toBe('[$sources.jobs] untyped source: the untyped url form was removed. Write `$type: http` (or the source type your host registers) on the entry.');
	});

	it('each untyped entry is reported, and a typed neighbour is not', () => {
		const diagnostics = run({ $sources: { a: 'GET /a', ok: { $type: 'http', url: 'GET /ok' }, b: { url: 'GET /b' } } });
		expect(diagnostics.map(d => [d.code, d.nodePath])).toStrictEqual([
			['untyped-source', '$sources.a'],
			['untyped-source', '$sources.b'],
		]);
	});

	it('a typed entry is not reported', () => {
		expect(run({ $sources: { jobs: { $type: 'http', url: 'GET /api/jobs' } } })).toStrictEqual([]);
	});
});

describe('untyped $actions entries', () => {
	it('the string form is an untyped-action-url error naming the entry, the url and the fix', () => {
		const diagnostics = run({ $actions: { save: 'POST /api/save' } });
		expect(diagnostics).toStrictEqual([
			{
				severity: 'error',
				type: '$actions',
				nodePath: '$actions.save',
				code: 'untyped-action-url',
				message:
					'[$actions.save] untyped action with a url ("POST /api/save"): the untyped http path was removed. Write `$type: http` (or the action type your host registers) on the entry. ' +
					'Only an action without a url (`resultKey`, `clear`: page state) stays untyped.',
			},
		]);
	});

	it('the { url } object form is the same error, and its other keys are not judged on top of it', () => {
		const diagnostics = run({ $actions: { save: { url: 'POST /api/save', strictParams: true, confirm: 'Sure?' } } });
		expect(diagnostics.map(d => [d.code, d.severity, d.nodePath])).toStrictEqual([['untyped-action-url', 'error', '$actions.save']]);
		expect(diagnostics[0]!.message).toContain('[$actions.save] untyped action with a url ("POST /api/save")');
		expect(diagnostics[0]!.message).toContain('Write `$type: http`');
	});

	it('an untyped entry without a url (resultKey / clear: page state) has no diagnostic', () => {
		expect(run({ $sources: { a: { $type: 'http', url: 'GET /a' } }, $actions: { openEdit: { resultKey: 'dialog' }, closeEdit: { resultKey: 'dialog', clear: true }, both: { resultKey: 'd', requestKey: 'r', reloadSources: ['a'], confirm: 'Sure?' } } })).toStrictEqual([]);
	});

	it('an unknown key of such an entry is still an unknown-action-key, and url / strictParams are not known keys of it', () => {
		const diagnostics = run({ $actions: { open: { resultKey: 'dialog', sucessMessage: 'x', strictParams: true, omitUrlParamsFromBody: true } } });
		expect(diagnostics.map(d => [d.code, d.severity, d.nodePath])).toStrictEqual([
			['unknown-action-key', 'error', '$actions.open'],
			['unknown-action-key', 'error', '$actions.open'],
			['unknown-action-key', 'error', '$actions.open'],
		]);
		expect(diagnostics[0]!.message).toContain('unknown action key "sucessMessage"');
		expect(diagnostics[0]!.message).toContain('Did you mean "successMessage"?');
		expect(diagnostics[1]!.message).toContain('unknown action key "strictParams"');
		expect(diagnostics[1]!.message).toContain('Known keys: resultKey, requestKey, reloadSources, confirm, successMessage, errorPrefix, notify, notifyFailure, concurrent, clear');
		expect(diagnostics[2]!.message).toContain('unknown action key "omitUrlParamsFromBody"');
	});

	it('a typed entry is unaffected', () => {
		expect(run({ $actions: { save: { $type: 'http', url: 'POST /api/save', confirm: 'Sure?' } } })).toStrictEqual([]);
	});
});

describe('untyped $queries entries', () => {
	it('the string form is an untyped-query error naming the entry, its url and the fix', () => {
		expect(run({ $queries: { look: 'GET /api/look' } })).toStrictEqual([
			{
				severity: 'error',
				type: '$queries',
				nodePath: '$queries.look',
				code: 'untyped-query',
				message: '[$queries.look] untyped query (url "GET /api/look"): the untyped url form was removed. Write `$type: get` (or the read type your host registers) on the entry.',
			},
		]);
	});

	it('the { url } object form is the same error, and an object without a url too', () => {
		const withUrl = run({ $queries: { look: { url: 'GET /api/look' } } });
		expect(withUrl.map(d => [d.code, d.severity, d.nodePath])).toStrictEqual([['untyped-query', 'error', '$queries.look']]);
		expect(withUrl[0]!.message).toContain('(url "GET /api/look")');
		const withoutUrl = run({ $queries: { look: {} } });
		expect(withoutUrl[0]!.message).toBe('[$queries.look] untyped query: the untyped url form was removed. Write `$type: get` (or the read type your host registers) on the entry.');
	});

	it('a typed query is unaffected', () => {
		expect(run({ $queries: { look: { $type: 'get', url: 'GET /api/look' } } })).toStrictEqual([]);
	});
});

describe('$brains', () => {
	it.each([
		['a map', { save: { $brain: '$brains.$http.post', url: 'POST /x' } }],
		['null (a key with nothing under it)', null],
		['an empty map', {}],
	])('the key with %s is a brains-removed error naming its replacements', (_label, value) => {
		const diagnostics = run({ $brains: value });
		expect(diagnostics.map(d => [d.code, d.severity, d.type, d.nodePath])).toStrictEqual([['brains-removed', 'error', '$brains', '$brains']]);
		const message = diagnostics[0]!.message;
		expect(message).toContain('`$brains` was removed');
		expect(message).toContain('`bind:`');
		expect(message).toContain('`$actions`');
		expect(message).toContain('`reloadSources`');
		expect(message).toContain('`$type: navigate`');
	});

	it('the page is still walked: a typo elsewhere is reported next to it', () => {
		const diagnostics = findUnknownKeys({ $brains: {}, $type: 'Label', label: 'x', labell: 'y' }, manifest);
		expect(diagnostics.map(d => d.code).sort()).toStrictEqual(['brains-removed', 'unknown-key']);
	});
});

describe('through compileDslDocument (what CI runs)', () => {
	const registry = createRegistry([{ name: 'Label', category: 'atomic', tags: [], knownKeys: ['label'], render: () => null }]);

	it('reports each removed form from the YAML text, as errors', () => {
		const yaml = ['$sources:', '  jobs: GET /api/jobs', '$actions:', '  save: POST /api/save', '  open:', '    resultKey: dialog', '$queries:', '  look: GET /api/look', '$brains:', '  b: {}', '$type: Label', 'label: x', ''].join('\n');
		const artifact = compileDslDocument(yaml, registry, { sourceTypes, actionTypes });
		expect(artifact.diagnostics.map(d => [d.code, d.severity, d.nodePath]).sort()).toStrictEqual(
			[
				['untyped-source', 'error', '$sources.jobs'],
				['untyped-action-url', 'error', '$actions.save'],
				['untyped-query', 'error', '$queries.look'],
				['brains-removed', 'error', '$brains'],
			].sort()
		);
	});
});
