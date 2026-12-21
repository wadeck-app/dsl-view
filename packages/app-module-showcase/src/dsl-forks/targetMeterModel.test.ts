import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { computeMeterGeometry } from './targetMeterModel.ts';

describe('computeMeterGeometry', () => {
	it('draws the fill and the target as percentages of max', () => {
		const geometry = computeMeterGeometry({ value: 40, max: 200, target: 150 });
		assert.equal(geometry.fillPercent, 20);
		assert.equal(geometry.targetPercent, 75);
		assert.deepEqual(geometry.problems, []);
	});

	it('draws no tick when there is no target, without reporting anything', () => {
		const geometry = computeMeterGeometry({ value: 1, max: 4 });
		assert.equal(geometry.targetPercent, undefined);
		assert.deepEqual(geometry.problems, []);
	});

	it('draws an empty meter and names the prop when max is not above 0', () => {
		for (const max of [0, -3, Number.NaN, '10', undefined]) {
			const geometry = computeMeterGeometry({ value: 5, max, target: 2 });
			assert.equal(geometry.fillPercent, 0);
			assert.equal(geometry.targetPercent, undefined);
			assert.equal(geometry.problems.length, 1);
			assert.match(geometry.problems[0] ?? '', /^max must be a number above 0/);
		}
	});

	it('clamps a value outside the scale and says so once', () => {
		assert.equal(computeMeterGeometry({ value: 150, max: 100 }).fillPercent, 100);
		assert.equal(computeMeterGeometry({ value: -5, max: 100 }).fillPercent, 0);
		assert.equal(computeMeterGeometry({ value: 150, max: 100 }).problems.length, 1);
	});

	it('draws an empty meter for a value that is not a number', () => {
		const geometry = computeMeterGeometry({ value: 'lots', max: 100 });
		assert.equal(geometry.fillPercent, 0);
		assert.match(geometry.problems[0] ?? '', /^value must be a number/);
	});

	it('drops a target outside the scale and keeps the fill', () => {
		const geometry = computeMeterGeometry({ value: 50, max: 100, target: 120 });
		assert.equal(geometry.fillPercent, 50);
		assert.equal(geometry.targetPercent, undefined);
		assert.match(geometry.problems[0] ?? '', /^target 120/);
	});

	it('falls back to the default tone for an unknown one and reports it', () => {
		const geometry = computeMeterGeometry({ value: 1, max: 2, tone: 'purple' });
		assert.equal(geometry.tone, 'default');
		assert.match(geometry.problems[0] ?? '', /tone "purple"/);
	});
});
