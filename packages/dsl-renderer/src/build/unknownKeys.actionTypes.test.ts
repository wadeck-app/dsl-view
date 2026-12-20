import { describe, expect, it } from 'vitest';

import type { ActionTypeDescriptor } from '../actionTypes.js';
import { findUnknownKeys } from './unknownKeys.js';

const manifest = { Label: { knownKeys: ['label'] } };
const page = (sections: Record<string, unknown>) => ({ ...sections, $type: 'Label', label: 'x' });

const seen: Array<{ name: string; actionNames: readonly string[] }> = [];
const types: Record<string, ActionTypeDescriptor> = {
	http: {
		specKeys: ['url', 'onSuccess'],
		access: 'write',
		validate: (name, spec, actionNames) => {
			seen.push({ name, actionNames });
			const problems = [];
			if (typeof spec['url'] !== 'string') {
				problems.push({ message: 'needs a url' });
			}
			if (typeof spec['onSuccess'] === 'string' && !actionNames.includes(spec['onSuccess'].replace(/^\$/, ''))) {
				problems.push({ message: `onSuccess ${spec['onSuccess']} is not a handler of the page`, severity: 'warning' as const });
			}
			return problems;
		},
	},
	get: { specKeys: ['url'], access: 'read', validate: () => [] },
};

const run = (sections: Record<string, unknown>, given: Record<string, ActionTypeDescriptor> | undefined = types) =>
	findUnknownKeys(page(sections), manifest, { actionTypes: given }).map(d => [d.code, d.severity, d.nodePath]);

describe('$actions entries written with $type', () => {
	it('a correct entry is not reported: lifecycle keys, type keys and $type are all accepted', () => {
		expect(run({ $actions: { save: { $type: 'http', url: 'POST /x', confirm: 'Sure?', successMessage: 'ok', reloadSources: true, resultKey: 'r', onSuccess: '$save' } } })).toStrictEqual([]);
	});

	it('without the host action types the entry is reported as unchecked, never silently accepted', () => {
		const diagnostics = findUnknownKeys(page({ $actions: { save: { $type: 'http', url: 'POST /x' } } }), manifest);
		expect(diagnostics).toStrictEqual([
			{
				severity: 'warning',
				type: '$actions',
				nodePath: '$actions.save',
				code: 'action-types-unchecked',
				message: '[$actions.save] $type "http" could not be checked: no action types were given to the compiler, so its keys are not validated. Pass `actionTypes` (the same object as the `actionTypes` prop of GenericPageRunner).',
			},
		]);
	});

	it('an unknown type lists the types of the host, a $type that is not a non-empty string is an error', () => {
		const [unknown] = findUnknownKeys(page({ $actions: { save: { $type: 'ftp' } } }), manifest, { actionTypes: types });
		expect([unknown!.code, unknown!.message]).toStrictEqual(['unknown-action-type', '[$actions.save] unknown action type "ftp". Types of this host: http, get.']);
		for (const value of [7, '', null]) {
			const [diagnostic] = findUnknownKeys(page({ $actions: { save: { $type: value } } }), manifest, { actionTypes: types });
			expect(diagnostic?.code, JSON.stringify(value)).toBe('unknown-action-type');
		}
	});

	it('a key of the untyped shape is unknown for a typed entry (strictParams belongs to the host type that wants it)', () => {
		const diagnostics = findUnknownKeys(page({ $actions: { save: { $type: 'http', url: 'POST /x', strictParams: true } } }), manifest, { actionTypes: types });
		expect(diagnostics.map(d => [d.code, d.severity])).toStrictEqual([['unknown-action-key', 'error']]);
		expect(diagnostics[0]!.message).toBe(
			'[$actions.save] unknown key "strictParams" for action type "http" - it has no effect. Keys: $type, confirm, successMessage, errorPrefix, notify, notifyFailure, concurrent, resultKey, requestKey, reloadSources, clear, url, onSuccess'
		);
	});

	it('the type is asked about the entry with the handlers of the page ($actions and $queries), and its severity is kept', () => {
		seen.length = 0;
		const diagnostics = findUnknownKeys(
			page({ $actions: { save: { $type: 'http', url: 'POST /x', onSuccess: '$ghost' } }, $queries: { look: { $type: 'get', url: 'GET /y' } } }),
			manifest,
			{ actionTypes: types }
		);
		expect(diagnostics.map(d => [d.code, d.severity, d.message])).toStrictEqual([['action-type-problem', 'warning', '[$actions.save] onSuccess $ghost is not a handler of the page']]);
		expect(seen).toStrictEqual([{ name: 'save', actionNames: ['save', 'look'] }]);
		expect(run({ $actions: { save: { $type: 'http', url: 'POST /x', onSuccess: '$look' } }, $queries: { look: { $type: 'get', url: 'GET /y' } } })).toStrictEqual([]);
	});

	it('the type is not asked when a key is already unknown', () => {
		seen.length = 0;
		run({ $actions: { save: { $type: 'http', bogus: 1 } } });
		expect(seen).toStrictEqual([]);
	});

	it('an entry without $type keeps the previous checks, whatever the host registered', () => {
		expect(run({ $actions: { a: 'POST /x', b: { url: 'POST /y', strictParams: true, confirm: 'Sure?' } } })).toStrictEqual([]);
		expect(run({ $actions: { b: { url: 'POST /y', sucessMessage: 'x' } } })).toStrictEqual([['unknown-action-key', 'error', '$actions.b']]);
	});
});

describe('$queries entries written with $type', () => {
	it('a read type is accepted with only the keys of the type, the lifecycle keys are not query keys', () => {
		expect(run({ $queries: { look: { $type: 'get', url: 'GET /y' } } })).toStrictEqual([]);
		const diagnostics = findUnknownKeys(page({ $queries: { look: { $type: 'get', url: 'GET /y', confirm: 'Sure?' } } }), manifest, { actionTypes: types });
		expect(diagnostics.map(d => [d.code, d.message])).toStrictEqual([['unknown-query-key', '[$queries.look] unknown key "confirm" for query type "get" - it has no effect. Keys: $type, url']]);
	});

	it('a write type is an error that names the read types of the host', () => {
		const diagnostics = findUnknownKeys(page({ $queries: { look: { $type: 'http', url: 'POST /y' } } }), manifest, { actionTypes: types });
		expect(diagnostics.map(d => [d.code, d.severity, d.nodePath])).toStrictEqual([['query-type-not-read', 'error', '$queries.look']]);
		expect(diagnostics[0]!.message).toBe('[$queries.look] type "http" writes: a query only reads. Use a read type (get) or move it to $actions.');
		expect(findUnknownKeys(page({ $queries: { look: { $type: 'http' } } }), manifest, { actionTypes: { http: types['http']! } })[0]!.message).toBe(
			'[$queries.look] type "http" writes: a query only reads. Use a read type (none registered) or move it to $actions.'
		);
	});

	it('a query without $type keeps its previous checks: a GET url and nothing else', () => {
		expect(run({ $queries: { look: 'GET /y', other: { url: 'GET /z' } } })).toStrictEqual([]);
		expect(run({ $queries: { look: 'POST /y' } })).toStrictEqual([['query-not-get', 'error', '$queries.look']]);
	});
});
