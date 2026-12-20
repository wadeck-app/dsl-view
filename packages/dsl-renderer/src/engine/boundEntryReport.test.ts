import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reportBoundEntry, resetBoundEntryReports } from './boundEntryReport.js';

let error: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
	resetBoundEntryReports();
	error = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
	resetBoundEntryReports();
});

const lines = (): string[] => error.mock.calls.map(call => String(call[0]));

describe('reportBoundEntry', () => {
	it('names the component and what to write for each problem', () => {
		reportBoundEntry('FieldText', 'unbound');
		reportBoundEntry('FieldText', 'edit-lost');
		reportBoundEntry('FieldText', 'no-writer', undefined, 'name');
		reportBoundEntry('SearchBar', 'both', 'urlParam', 'q');
		const [unbound, lost, noWriter, both] = lines();
		expect(unbound).toContain('[FieldText] has no "bind"');
		expect(unbound).toContain('bind: <variable name>');
		expect(lost).toContain('[FieldText] changed but the node has no "bind": the edit is lost');
		expect(noWriter).toContain('[FieldText] bind "name" cannot be written');
		expect(both).toContain('[SearchBar] has both "bind" ("q") and "urlParam": "urlParam" wins');
		expect(error).toHaveBeenCalledTimes(4);
	});

	it('mentions the urlParam alternative of the component', () => {
		reportBoundEntry('SearchBar', 'unbound', 'urlParam');
		expect(lines()[0]).toContain('no "bind" (or "urlParam")');
	});

	it('reports once per component type and problem', () => {
		reportBoundEntry('FieldText', 'edit-lost');
		reportBoundEntry('FieldText', 'edit-lost');
		reportBoundEntry('Switch', 'edit-lost');
		reportBoundEntry('FieldText', 'unbound');
		expect(error).toHaveBeenCalledTimes(3);
	});

	it('says nothing in a production build', () => {
		vi.stubEnv('NODE_ENV', 'production');
		reportBoundEntry('FieldText', 'edit-lost');
		expect(error).not.toHaveBeenCalled();
		vi.unstubAllEnvs();
		// Not remembered while silent: the same report is made once development is back.
		reportBoundEntry('FieldText', 'edit-lost');
		expect(error).toHaveBeenCalledTimes(1);
	});
});
