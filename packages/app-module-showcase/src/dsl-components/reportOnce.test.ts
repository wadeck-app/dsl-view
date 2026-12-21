import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { reportOnce, resetReportedForTests } from './reportOnce.ts';

describe('reportOnce', () => {
	beforeEach(resetReportedForTests);

	it('logs a message once however often it is reported', () => {
		const logged: string[] = [];
		reportOnce('same', (m) => logged.push(m));
		reportOnce('same', (m) => logged.push(m));
		reportOnce('other', (m) => logged.push(m));
		assert.deepEqual(logged, ['same', 'other']);
	});
});
