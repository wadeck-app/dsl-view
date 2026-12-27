import { isExpressionString } from '../engine/expression.js';

// Pure and Node-free: finds, in the nodes of one page, the props bound to the page's sources. The generator turns each one into a type
// assertion (pageTypesGenerator.ts); this file only reads the YAML shape.

/** One step of a `$sources.<name>.<path>` read: an object key, or an element of an array. */
export type PathSegment = { kind: 'key'; name: string } | { kind: 'index' };

/** A prop whose WHOLE value is `$sources.<name>[.path]`: it can be checked against the prop type. */
export interface CheckedBinding {
	kind: 'checked';
	/** `$`, `$.children[2].items[0]`: where the node sits in the page. */
	nodePath: string;
	/** The node's `$type`, a component name. */
	type: string;
	prop: string;
	/** The authored value. */
	raw: string;
	source: string;
	segments: PathSegment[];
}

/** A prop bound by an expression (`$sources.a || x`, `!$sources.a`, `$vars.x`, `$concat(...)`): not checked, and said so. */
export interface UncheckedBinding {
	kind: 'unchecked';
	nodePath: string;
	type: string;
	prop: string;
	raw: string;
}

/** A node the walk cannot reach (it sits inside a plain map or a list of maps): none of its bound props is checked, and the host is told. */
export interface UnwalkedNode {
	kind: 'unwalked';
	nodePath: string;
	type: string;
}

export type Binding = CheckedBinding | UncheckedBinding | UnwalkedNode;

// Source name, then keys (`.items`), numeric segments (`.0`) and brackets (`[0]`).
const SOURCE_READ = /^\$sources\.([A-Za-z_][A-Za-z0-9_]*)((?:\.[A-Za-z_][A-Za-z0-9_]*|\.[0-9]+|\[[0-9]+\])*)$/;
const SEGMENT = /\.([A-Za-z_][A-Za-z0-9_]*)|\.[0-9]+|\[[0-9]+\]/g;

function isNode(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value) && typeof (value as Record<string, unknown>)['$type'] === 'string';
}

function parseBinding(value: string): { source: string; segments: PathSegment[] } | undefined {
	const match = SOURCE_READ.exec(value);
	if (!match) {
		return undefined;
	}
	const segments: PathSegment[] = [];
	for (const part of match[2]!.matchAll(SEGMENT)) {
		segments.push(part[1] !== undefined ? { kind: 'key', name: part[1] } : { kind: 'index' });
	}
	return { source: match[1]!, segments };
}

/**
 * Every bound prop of the nodes of a page, in document order. A node is a map with a string `$type`; its children are the values of its
 * non-`$` keys that are a node or a list of nodes, whatever the key (`children`, `items`, `footer`). `$`-keys (`$sources`, `$actions`,
 * `$queries`, `$vars`...) are not nodes. One map of nodes is known: the `variants` of an `AbTest` (`variants.<name>.view`).
 * Any other node inside a plain map or list of maps (`columns[].render`, a `mapSlot`) is not walked and comes back as an `unwalked`
 * binding, so the silence never hides a page that was not judged.
 */
export function collectBindings(page: Record<string, unknown>): Binding[] {
	const out: Binding[] = [];
	// The nodes found anywhere under a value the walk does not enter: reported, not visited.
	const reportUnwalked = (value: unknown, path: string): void => {
		if (isNode(value)) {
			out.push({ kind: 'unwalked', nodePath: path, type: value['$type'] as string });
		} else if (Array.isArray(value)) {
			value.forEach((item, i) => reportUnwalked(item, `${path}[${i}]`));
		} else if (typeof value === 'object' && value !== null) {
			for (const [k, v] of Object.entries(value)) {
				if (!k.startsWith('$')) {
					reportUnwalked(v, `${path}.${k}`);
				}
			}
		}
	};
	const visit = (node: Record<string, unknown>, nodePath: string): void => {
		const type = node['$type'];
		for (const [key, value] of Object.entries(node)) {
			if (key.startsWith('$')) {
				continue;
			}
			if (type === 'AbTest' && key === 'variants' && typeof value === 'object' && value !== null && !Array.isArray(value)) {
				for (const [name, variant] of Object.entries(value)) {
					const view = typeof variant === 'object' && variant !== null ? (variant as Record<string, unknown>)['view'] : undefined;
					if (isNode(view)) {
						visit(view, `${nodePath}.variants.${name}.view`);
					}
				}
			} else if (isNode(value)) {
				visit(value, `${nodePath}.${key}`);
			} else if (Array.isArray(value)) {
				value.forEach((item, i) => {
					if (isNode(item)) {
						visit(item, `${nodePath}.${key}[${i}]`);
					} else {
						reportUnwalked(item, `${nodePath}.${key}[${i}]`);
					}
				});
			} else if (typeof value === 'object' && value !== null) {
				reportUnwalked(value, `${nodePath}.${key}`);
			} else if (typeof value === 'string' && typeof type === 'string' && isExpressionString(value)) {
				const parsed = parseBinding(value);
				out.push(parsed ? { kind: 'checked', nodePath, type, prop: key, raw: value, ...parsed } : { kind: 'unchecked', nodePath, type, prop: key, raw: value });
			}
		}
	};
	visit(page, '$');
	return out;
}
