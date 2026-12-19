import { ts } from 'ts-morph';

/**
 * Glue a business component must not contain: it loads data, polls or reads the URL itself. A page declares those in its YAML view (`$sources` with
 * `url` and `poll`, `$urlParam`) and passes the result to the component as props, so the page says where its data comes from and the component only
 * shows it. Parsed with the TypeScript parser, not matched as text: a comment, a string or a method of another object (`client.fetch`) is never taken
 * for the global.
 *
 * Only the primitives are seen here: a component that calls a helper which itself calls `fetch` is reported at the helper by this analysis; the caller is
 * reported by `glueViaHelper.ts`, which follows the imports.
 */

export type GlueKind = 'network' | 'polling' | 'url';

export interface GlueFinding {
	kind: GlueKind;
	line: number;
	// Character offset of the primitive in the source, to tell which declaration holds it.
	offset: number;
	message: string;
}

const MESSAGES: Record<GlueKind, string> = {
	network:
		'A business component loads data itself. Declare the request as a `$sources` entry of the YAML view (url, params, poll) and pass the answer as a prop; a mutation is an action of the view.',
	polling:
		'A business component polls with setInterval. Set `poll` on the `$sources` entry of the YAML view that holds the data and pass the answer as a prop; a clock that only re-renders (a relative time) is `useTickingClock` of dsl-ui.',
	url: 'A business component reads or writes the URL itself. Read a parameter with `$urlParam.<name>` in the YAML view (or a dsl-ui component with `urlParam`) and pass it as a prop.',
};

const NETWORK_FUNCTIONS = new Set(['fetch']);
const NETWORK_CONSTRUCTORS = new Set(['XMLHttpRequest', 'WebSocket', 'EventSource']);
const URL_HOOKS = new Set(['useSearchParams']);
const LOCATION_FIELDS = new Set(['search', 'href', 'hash', 'pathname']);
const HISTORY_WRITES = new Set(['pushState', 'replaceState']);
const GLOBAL_OBJECTS = new Set(['window', 'globalThis', 'self']);

const isGlobalObject = (node: ts.Expression): boolean => ts.isIdentifier(node) && GLOBAL_OBJECTS.has(node.text);

// `location` or `window.location`: the global one, never `props.location`.
function isGlobalLocation(node: ts.Expression): boolean {
	if (ts.isIdentifier(node)) {
		return node.text === 'location';
	}
	return ts.isPropertyAccessExpression(node) && node.name.text === 'location' && isGlobalObject(node.expression);
}

function isGlobalNamed(node: ts.Expression, name: string): boolean {
	if (ts.isIdentifier(node)) {
		return node.text === name;
	}
	return ts.isPropertyAccessExpression(node) && node.name.text === name && isGlobalObject(node.expression);
}

function classify(node: ts.Node): GlueKind | undefined {
	if (ts.isCallExpression(node)) {
		const callee = node.expression;
		if (ts.isIdentifier(callee) && NETWORK_FUNCTIONS.has(callee.text)) {
			return 'network';
		}
		if (ts.isIdentifier(callee) && callee.text === 'setInterval') {
			return 'polling';
		}
		if (ts.isIdentifier(callee) && URL_HOOKS.has(callee.text)) {
			return 'url';
		}
		if (ts.isPropertyAccessExpression(callee)) {
			if (isGlobalObject(callee.expression) && NETWORK_FUNCTIONS.has(callee.name.text)) {
				return 'network';
			}
			if (isGlobalObject(callee.expression) && callee.name.text === 'setInterval') {
				return 'polling';
			}
			if (isGlobalNamed(callee.expression, 'navigator') && callee.name.text === 'sendBeacon') {
				return 'network';
			}
			if (isGlobalNamed(callee.expression, 'history') && HISTORY_WRITES.has(callee.name.text)) {
				return 'url';
			}
		}
	}
	if (ts.isNewExpression(node) && ts.isIdentifier(node.expression)) {
		if (NETWORK_CONSTRUCTORS.has(node.expression.text)) {
			return 'network';
		}
	}
	if (ts.isPropertyAccessExpression(node) && LOCATION_FIELDS.has(node.name.text) && isGlobalLocation(node.expression)) {
		return 'url';
	}
	return undefined;
}

export function findGlueInComponent(file: string, source: string): GlueFinding[] {
	const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
	const findings: GlueFinding[] = [];
	const visit = (node: ts.Node): void => {
		const kind = classify(node);
		if (kind !== undefined) {
			findings.push({ kind, line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1, offset: node.getStart(sourceFile), message: MESSAGES[kind] });
		}
		ts.forEachChild(node, visit);
	};
	visit(sourceFile);
	return findings;
}
