import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { deriveItem, formatUsage, groupByPressure, NO_GROUP, validateRows } from './usageBoardModel.ts';

describe('deriveItem', () => {
	it('is ok below the target, near at the target, over above the limit', () => {
		assert.equal(deriveItem({ label: 'a', used: 10, limit: 100, target: 80 }).state, 'ok');
		assert.equal(deriveItem({ label: 'a', used: 80, limit: 100, target: 80 }).state, 'near');
		assert.equal(deriveItem({ label: 'a', used: 101, limit: 100, target: 80 }).state, 'over');
	});

	it('is ok without a target until the limit is crossed', () => {
		assert.equal(deriveItem({ label: 'a', used: 100, limit: 100 }).state, 'ok');
	});

	it('never fills past the limit, and still reports the real percentage', () => {
		const item = deriveItem({ label: 'a', used: 150, limit: 100 });
		assert.equal(item.fillValue, 100);
		assert.equal(item.percent, 150);
		assert.equal(item.tone, 'danger');
	});
});

describe('groupByPressure', () => {
	it('keeps groups in order of first appearance and puts the most loaded row first', () => {
		const groups = groupByPressure([
			{ label: 'low', used: 1, limit: 10, group: 'B' },
			{ label: 'x', used: 5, limit: 10, group: 'A' },
			{ label: 'high', used: 9, limit: 10, group: 'B' },
		]);
		assert.deepEqual(
			groups.map((g) => [g.title, g.items.map((i) => i.row.label)]),
			[
				['B', ['high', 'low']],
				['A', ['x']],
			],
		);
	});

	it('puts rows with no group under the fallback title', () => {
		assert.equal(groupByPressure([{ label: 'a', used: 1, limit: 2 }])[0]?.title, NO_GROUP);
	});
});

describe('validateRows', () => {
	it('keeps the valid rows and names each rejected one with its index', () => {
		const { rows, problems } = validateRows([{ label: 'ok', used: 1, limit: 2 }, { label: '', used: 1, limit: 2 }, { label: 'zero', used: 1, limit: 0 }, 'text', null]);
		assert.equal(rows.length, 1);
		assert.equal(problems.length, 4);
		assert.match(problems[0] ?? '', /^row 1 skipped/);
	});

	it('reports a value that is not a list', () => {
		for (const raw of [undefined, 'rows', { a: 1 }]) {
			const { rows, problems } = validateRows(raw);
			assert.deepEqual(rows, []);
			assert.match(problems[0] ?? '', /^rows must be a list/);
		}
	});
});

describe('formatUsage', () => {
	it('writes used of limit, unit and percentage', () => {
		assert.equal(formatUsage(deriveItem({ label: 'a', used: 12, limit: 20 }), 'GB'), '12 of 20 GB (60%)');
		assert.equal(formatUsage(deriveItem({ label: 'a', used: 1, limit: 4 }), undefined), '1 of 4 (25%)');
	});
});
