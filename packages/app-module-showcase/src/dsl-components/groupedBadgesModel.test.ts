import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { groupTags, validateTags } from './groupedBadgesModel.ts';

describe('groupTags', () => {
	it('sorts groups and labels, de-duplicates and puts the unnamed group last', () => {
		const groups = groupTags([{ label: 'b', group: 'Z' }, { label: 'x' }, { label: 'a', group: 'Z' }, { label: 'a', group: 'Z' }, { label: 'c', group: 'A' }], 0);
		assert.deepEqual(
			groups.map((g) => [g.title, g.shown, g.total]),
			[
				['A', ['c'], 1],
				['Z', ['a', 'b'], 2],
				['Other', ['x'], 1],
			],
		);
	});

	it('caps each group and counts what it hid', () => {
		const [group] = groupTags([{ label: 'a' }, { label: 'b' }, { label: 'c' }], 2);
		assert.deepEqual([group?.shown, group?.hidden, group?.total], [['a', 'b'], 1, 3]);
	});
});

describe('validateTags', () => {
	it('skips a tag with no label and reports its index', () => {
		const { tags, problems } = validateTags([{ label: 'a' }, { label: '' }, 3]);
		assert.equal(tags.length, 1);
		assert.equal(problems.length, 2);
		assert.match(problems[1] ?? '', /^item 2 skipped/);
	});
});
