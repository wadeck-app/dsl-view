import { describe, expect, it } from 'vitest';

import * as publicApi from '../index.js';
import * as diagnostics from '../utils/diagnostics/devDiagnostics.js';

// A module component reports an authoring mistake the way dsl-ui does (development only, silent in production) instead of keeping its own warn helper.
describe('authoring report exports', () => {
	it('exports reportAuthoringMistake and reportAuthoringError from the package entry', () => {
		expect(publicApi.reportAuthoringMistake).toBe(diagnostics.reportAuthoringMistake);
		expect(publicApi.reportAuthoringError).toBe(diagnostics.reportAuthoringError);
	});
});
