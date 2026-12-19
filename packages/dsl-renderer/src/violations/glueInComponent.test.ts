import { describe, expect, it } from 'vitest';

import { findGlueInComponent } from './glueInComponent.js';

const kinds = (source: string) => findGlueInComponent('X.tsx', source).map((finding) => finding.kind);

describe('findGlueInComponent', () => {
	it('flags a network call: fetch, XMLHttpRequest, WebSocket, EventSource, sendBeacon', () => {
		expect(kinds('export const a = () => fetch("/api");')).toEqual(['network']);
		expect(kinds('const x = new XMLHttpRequest();')).toEqual(['network']);
		expect(kinds('const x = new WebSocket("ws://h");')).toEqual(['network']);
		expect(kinds('const x = new EventSource("/s");')).toEqual(['network']);
		expect(kinds('navigator.sendBeacon("/b", "x");')).toEqual(['network']);
	});

	it('flags polling with setInterval, not the one-shot setTimeout (a debounce or a "copied" feedback is behaviour of the component)', () => {
		expect(kinds('const id = setInterval(() => undefined, 1000);')).toEqual(['polling']);
		expect(kinds('const id = setTimeout(() => undefined, 1000);')).toEqual([]);
	});

	it('flags a read of the URL: location, URLSearchParams, useSearchParams, history writes', () => {
		expect(kinds('const q = window.location.search;')).toEqual(['url']);
		expect(kinds('const h = location.href;')).toEqual(['url']);
		expect(kinds('const p = new URLSearchParams(window.location.search);')).toEqual(['url']);
		expect(kinds('const [p] = useSearchParams();')).toEqual(['url']);
		expect(kinds('history.replaceState(null, "", "/x");')).toEqual(['url']);
	});

	it('gives the line and a message that names the YAML construct to use instead', () => {
		const [finding] = findGlueInComponent('X.tsx', 'const a = 1;\nconst b = fetch("/x");\n');
		expect(finding?.line).toBe(2);
		expect(finding?.message).toContain('$sources');
		const [url] = findGlueInComponent('X.tsx', 'const q = location.search;\n');
		expect(url?.message).toContain('$urlParam');
	});

	it('names useTickingClock of dsl-ui for a clock that re-renders, not only the poll of a source', () => {
		const [finding] = findGlueInComponent('X.tsx', 'const id = setInterval(() => undefined, 1000);');
		expect(finding?.message).toContain('useTickingClock');
	});

	it('does not read comments or strings, nor a method that merely shares a name', () => {
		expect(kinds('// fetch("/x") and setInterval(f, 1)\nconst a = 1;')).toEqual([]);
		expect(kinds('const text = "call fetch( then location.search";')).toEqual([]);
		expect(kinds('const a = client.fetch("/x");')).toEqual([]);
		expect(kinds('const a = props.location.search;')).toEqual([]);
	});

	it('does not take URLSearchParams for a read of the URL: building the query of a request is not reading the page address', () => {
		expect(kinds('const p = new URLSearchParams({ day: "1" }); p.set("limit", "5");')).toEqual([]);
	});

	it('reads a .ts file as well as a .tsx file', () => {
		expect(findGlueInComponent('data/http.ts', 'export const get = () => fetch("/x");')).toHaveLength(1);
	});
});
