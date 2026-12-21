import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { summarize, validateItems } from './checklistModel.ts';

describe('summarize', () => {
	it('counts, names the next open step and says it in words', () => {
		const summary = summarize([
			{ label: 'a', done: true },
			{ label: 'b', done: false },
			{ label: 'c', done: false },
		]);
		assert.deepEqual(summary, { doneCount: 1, total: 3, next: 'b', sentence: '1 of 3 done' });
	});

	it('says "All done" and has no next step when everything is done', () => {
		const summary = summarize([{ label: 'a', done: true }]);
		assert.equal(summary.sentence, 'All done');
		assert.equal(summary.next, undefined);
	});

	it('says "Nothing to do" for an empty list', () => {
		assert.equal(summarize([]).sentence, 'Nothing to do');
	});
});

describe('validateItems', () => {
	it('skips an item without a boolean done and names it', () => {
		const { items, problems } = validateItems([{ label: 'a', done: 'yes' }, { label: 'b', done: true }]);
		assert.equal(items.length, 1);
		assert.match(problems[0] ?? '', /^item 0 skipped/);
	});

	it('reports a value that is not a list', () => {
		assert.match(validateItems(undefined).problems[0] ?? '', /^items must be a list/);
	});
});
