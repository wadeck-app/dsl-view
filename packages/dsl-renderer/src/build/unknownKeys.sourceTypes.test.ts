import { describe, expect, it } from 'vitest';

import type { SourceTypeDescriptor } from '../sourceTypes.js';
import { findUnknownKeys } from './unknownKeys.js';

const manifest = { Label: { knownKeys: ['label'] } };
const page = (sources: unknown) => ({ $sources: sources, $type: 'Label', label: 'x' });

const validateCalls: string[] = [];
const types: Record<string, SourceTypeDescriptor> = {
	http: {
		specKeys: ['url', 'poll'],
		validate: (name, spec) => {
			validateCalls.push(name);
			return typeof spec['url'] === 'string' ? [] : [{ message: 'needs a url' }];
		},
	},
	storage: {
		specKeys: ['area', 'key'],
		validate: () => [{ message: 'prefer sessionStorage', severity: 'warning' }],
	},
};

const summary = (sources: unknown, given: Record<string, SourceTypeDescriptor> | undefined = types) =>
	findUnknownKeys(page(sources), manifest, { sourceTypes: given }).map(d => [d.code, d.severity, d.nodePath]);

describe('$sources entries written with $type', () => {
	it('a correct entry is not reported, params and the type keys included', () => {
		expect(summary({ job: { $type: 'http', url: 'GET /x', poll: '5s', params: { id: '$route.id' } } })).toStrictEqual([]);
	});

	it('without the host source types the entry is reported as unchecked, never silently accepted', () => {
		const diagnostics = findUnknownKeys(page({ job: { $type: 'http', url: 'GET /x' } }), manifest);
		expect(diagnostics).toStrictEqual([
			{
				severity: 'warning',
				type: '$sources',
				nodePath: '$sources.job',
				code: 'source-types-unchecked',
				message: '[$sources.job] $type "http" could not be checked: no source types were given to the compiler, so its keys are not validated. Pass `sourceTypes` (the same object as the `sourceTypes` prop of GenericPageRunner).',
			},
		]);
	});

	it('an unknown type is an error that lists the types of the host, and none registered is said so', () => {
		const diagnostics = findUnknownKeys(page({ job: { $type: 'ftp', url: 'x' } }), manifest, { sourceTypes: types });
		expect(diagnostics.map(d => [d.code, d.severity])).toStrictEqual([['unknown-source-type', 'error']]);
		expect(diagnostics[0]!.message).toBe('[$sources.job] unknown source type "ftp". Types of this host: http, storage.');
		expect(findUnknownKeys(page({ job: { $type: 'ftp' } }), manifest, { sourceTypes: {} })[0]!.message).toBe(
			'[$sources.job] unknown source type "ftp". Types of this host: (none registered).'
		);
	});

	it('a $type that is not a non-empty string is an error', () => {
		for (const value of [42, '', null, ['http']]) {
			const [diagnostic] = findUnknownKeys(page({ job: { $type: value } }), manifest, { sourceTypes: types });
			expect(diagnostic?.code, JSON.stringify(value)).toBe('unknown-source-type');
			expect(diagnostic?.message).toContain('"$type" must name a source type of the host');
		}
	});

	it('a key the type does not declare is an error listing its keys, and the type is not asked about that entry', () => {
		validateCalls.length = 0;
		const diagnostics = findUnknownKeys(page({ job: { $type: 'http', url: 'GET /x', cache: '30s' } }), manifest, { sourceTypes: types });
		expect(diagnostics.map(d => [d.code, d.severity])).toStrictEqual([['unknown-source-key', 'error']]);
		expect(diagnostics[0]!.message).toBe('[$sources.job] unknown key "cache" for source type "http" - it has no effect. Keys: $type, params, url, poll');
		expect(validateCalls).toStrictEqual([]);
	});

	it('the problems the type finds keep their own severity, error by default', () => {
		expect(summary({ job: { $type: 'http' }, prefs: { $type: 'storage', area: 'local', key: 'k' } })).toStrictEqual([
			['source-type-problem', 'error', '$sources.job'],
			['source-type-problem', 'warning', '$sources.prefs'],
		]);
		expect(findUnknownKeys(page({ job: { $type: 'http' } }), manifest, { sourceTypes: types })[0]!.message).toBe('[$sources.job] needs a url');
	});

	it('an entry without $type keeps the previous checks, whatever the host registered', () => {
		expect(summary({ a: 'GET /x', b: { url: 'GET /y', poll: '5s' } })).toStrictEqual([]);
		expect(summary({ b: { url: 'GET /y', dependsOn: 'z' } })).toStrictEqual([['unknown-source-key', 'error', '$sources.b']]);
	});
});

describe('dependencies between $sources entries of a page with a $type entry', () => {
	const dependent = { $type: 'http', url: 'GET /api/jobs/{id}', params: { id: '$source.owner.id' } };
	const codes = (sources: unknown) =>
		findUnknownKeys(page(sources), manifest, { sourceTypes: types })
			.filter(d => d.type === '$sources' && d.nodePath === '$sources')
			.map(d => [d.code, d.message]);

	it('a typed entry reading a typed entry is fine', () => {
		expect(codes({ owner: { $type: 'http', url: 'GET /api/owner' }, job: dependent })).toStrictEqual([]);
	});

	it('a typed entry reading something that is not a source would never start: named, with the sources of the page', () => {
		expect(codes({ job: dependent })).toStrictEqual([
			['source-dependency-unknown', '[$sources.job] `params` reads $source.owner, which is not a source of this page: it would never start. Sources: job.'],
		]);
	});

	it('an entry read through the fetcher cannot read a typed entry: the fetcher path would resolve it to an empty string', () => {
		expect(codes({ owner: { $type: 'http', url: 'GET /api/owner' }, job: { url: 'GET /api/jobs/{id}', params: { id: '$source.owner.id' } } })).toStrictEqual([
			['typed-source-dependency', '[$sources.job] reads $source.owner, a source written with $type: only a $type entry can read one. Give job a $type too.'],
		]);
	});

	it('entries reading each other are reported once, with the loop', () => {
		const a = { $type: 'http', url: 'GET /a', params: { x: '$source.b.id' } };
		const b = { $type: 'http', url: 'GET /b', params: { x: '$source.a.id' } };
		expect(codes({ a, b })).toStrictEqual([['source-dependency-cycle', '[$sources.a] sources read each other (a -> b -> a): none of them would start.']]);
		expect(codes({ self: { $type: 'http', url: 'GET /s', params: { x: '$source.self.id' } } })).toStrictEqual([
			['source-dependency-cycle', '[$sources.self] sources read each other (self -> self): none of them would start.'],
		]);
	});

	it('a page without any typed entry is not judged here: its checks are unchanged', () => {
		expect(codes({ job: { url: 'GET /api/jobs/{id}', params: { id: '$source.ghost.id' } } })).toStrictEqual([]);
	});
});
