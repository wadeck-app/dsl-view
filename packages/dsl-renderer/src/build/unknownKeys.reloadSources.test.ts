import { describe, expect, it } from 'vitest';

import type { ActionTypeDescriptor } from '../hostTypes/actionTypes.js';
import type { SourceTypeDescriptor } from '../hostTypes/sourceTypes.js';
import { findUnknownKeys } from './unknownKeys.js';

// `reloadSources: [name]` is read at run time only to warn in development; a typo reloads nothing. The static check says it in CI.

const manifest = { Label: { knownKeys: ['label'] } };
const page = (sections: Record<string, unknown>) => ({ ...sections, $type: 'Label', label: 'x' });
const sourceTypes: Record<string, SourceTypeDescriptor> = { http: { specKeys: ['url'], validate: () => [], typeOf: () => ({ typeExpr: 'unknown' }) } };
const actionTypes: Record<string, ActionTypeDescriptor> = { http: { specKeys: ['url'], access: 'write', validate: () => [], typeOf: () => ({}) } };
const run = (sections: Record<string, unknown>) => findUnknownKeys(page(sections), manifest, { sourceTypes, actionTypes });

const sources = { jobs: { $type: 'http', url: 'GET /api/jobs' }, owners: { $type: 'http', url: 'GET /api/owners' } };

describe('unknown-reload-source', () => {
	it('names the action, the unknown source, a close name and the sources of the page', () => {
		const diagnostics = run({ $sources: sources, $actions: { save: { $type: 'http', url: 'POST /api/save', reloadSources: ['jobz', 'owners'] } } });
		expect(diagnostics).toStrictEqual([
			{
				severity: 'error',
				type: '$actions',
				nodePath: '$actions.save',
				code: 'unknown-reload-source',
				message: '[$actions.save] reloadSources names "jobz", which is not a source of this page, so nothing is reloaded for it. Did you mean "jobs"? Sources: jobs, owners.',
			},
		]);
	});

	it('is reported on a page-state action too, and says when the page has no sources', () => {
		const diagnostics = run({ $actions: { open: { resultKey: 'dialog', reloadSources: ['jobs'] } } });
		expect(diagnostics.map(d => [d.code, d.message])).toStrictEqual([
			['unknown-reload-source', '[$actions.open] reloadSources names "jobs", which is not a source of this page, so nothing is reloaded for it. Sources: (no $sources).'],
		]);
	});

	it('reports each unknown name once', () => {
		const diagnostics = run({ $sources: sources, $actions: { save: { $type: 'http', url: 'POST /x', reloadSources: ['a', 'b'] } } });
		expect(diagnostics.filter(d => d.code === 'unknown-reload-source')).toHaveLength(2);
	});

	it.each([
		['a known list', ['jobs']],
		['true (every source)', true],
		['false', false],
		['an empty list', []],
	])('does not report %s', (_label, reloadSources) => {
		expect(run({ $sources: sources, $actions: { save: { $type: 'http', url: 'POST /x', reloadSources } } })).toStrictEqual([]);
	});

	it('ignores an entry that is not a map, and an item that is not a name (other checks own those)', () => {
		expect(run({ $sources: sources, $actions: { a: null, b: { resultKey: 'x', reloadSources: [1, null] } } })).toStrictEqual([]);
	});
});
