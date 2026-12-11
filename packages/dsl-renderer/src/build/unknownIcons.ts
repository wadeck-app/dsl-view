import type { CompiledDslDiagnostic } from '../compiledDslArtifact.js';
import type { DslKeysManifest } from './unknownKeys.js';

// Isomorphic and React-free like unknownKeys: a CLI checks the views of a module against the JSON manifest and the icon vocabulary of the dsl-ui it
// installed. Needed because `reportAuthoringMistake` prints nothing in a production build, which is what the shell serves: an unknown name
// ("Plus", "Wand2") was drawn as a word on a button with no warning at all.

export interface UnknownIconsOptions {
	/** The icon names of the installed dsl-ui (`ICON_NAMES`). An empty list is refused: it would report every icon, or accept everything. */
	iconNames: readonly string[];
	/** Names that look like the one given (`closestIconNames` of the installed dsl-ui); without it the report names no suggestion. */
	closest?: (name: string) => readonly string[];
}

// An expression ($sources.x, $vars.y, ...) is a value known at runtime only.
const isExpression = (value: string): boolean => value.startsWith('$');

/**
 * Every value written in an `@iconProp` prop of a node of the document that is not an icon name: severity `error`, code `unknown-icon`, with the
 * closest names and the lowercase rule. Types the manifest does not know (a module component) are not looked at: another check owns them.
 */
export function findUnknownIcons(doc: unknown, manifest: DslKeysManifest, options: UnknownIconsOptions): CompiledDslDiagnostic[] {
	if (options.iconNames.length === 0) {
		throw new Error('[findUnknownIcons] iconNames is empty: pass ICON_NAMES of the installed @wadeck-app/dsl-ui. An empty list would report every icon as unknown.');
	}
	const known = new Set(options.iconNames);
	const diagnostics: CompiledDslDiagnostic[] = [];
	visit(doc, '', manifest, known, options, diagnostics);
	return diagnostics;
}

function visit(value: unknown, path: string, manifest: DslKeysManifest, known: Set<string>, options: UnknownIconsOptions, out: CompiledDslDiagnostic[]): void {
	if (Array.isArray(value)) {
		value.forEach((item, index) => visit(item, `${path}[${index}]`, manifest, known, options, out));
		return;
	}
	if (value === null || typeof value !== 'object') {
		return;
	}
	const record = value as Record<string, unknown>;
	const type = record['$type'];
	if (typeof type === 'string') {
		for (const prop of manifest[type]?.iconProps ?? []) {
			const written = record[prop];
			if (typeof written !== 'string' || written === '' || isExpression(written) || known.has(written)) {
				continue;
			}
			out.push({
				severity: 'error',
				type,
				nodePath: path === '' ? prop : `${path}.${prop}`,
				code: 'unknown-icon',
				message: `[${type}] ${prop} "${written}" is not an icon name: it is drawn as text or not at all.${advice(written, options)} Supported icons: ${[...known].join(', ')}.`,
			});
		}
	}
	for (const [key, child] of Object.entries(record)) {
		visit(child, path === '' ? key : `${path}.${key}`, manifest, known, options, out);
	}
}

function advice(name: string, options: UnknownIconsOptions): string {
	const closest = options.closest?.(name) ?? [];
	const parts: string[] = [];
	if (closest.length > 0) {
		parts.push(`Did you mean: ${closest.join(', ')}?`);
	}
	if (name !== name.toLowerCase()) {
		parts.push('Icon names are lowercase with dashes.');
	}
	return parts.length > 0 ? ` ${parts.join(' ')}` : '';
}
