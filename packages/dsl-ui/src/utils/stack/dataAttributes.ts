import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';

const DATA_KEY = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/**
 * Same as {@link dataAttributes}, for a component that validates what a DSL page wrote: `data` must be a map, a key must be lowercase words
 * joined by dashes, a value must be text, a number or a boolean. Anything else is reported (naming `component`) and dropped; `null` and
 * `undefined` values are skipped silently. Shared by ListRow, SearchBar and FieldText so the convention cannot drift.
 */
export function validatedDataAttributes(component: string, data: unknown): Record<string, string> {
	if (data === undefined || data === null) {
		return {};
	}
	if (typeof data !== 'object' || Array.isArray(data)) {
		reportAuthoringMistake(`[${component}] data must be a map of key to text, number or boolean; got ${Array.isArray(data) ? 'a list' : typeof data}, ignored.`);
		return {};
	}
	const attributes: Record<string, string> = {};
	for (const [key, value] of Object.entries(data)) {
		if (value === undefined || value === null) {
			continue;
		}
		if (!DATA_KEY.test(key)) {
			reportAuthoringMistake(`[${component}] data key "${key}" cannot be an attribute name (lowercase words joined by dashes: "session-id"); dropped.`);
			continue;
		}
		if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') {
			reportAuthoringMistake(`[${component}] data "${key}" is ${Array.isArray(value) ? 'a list' : typeof value}: only text, numbers and booleans can be written as an attribute; dropped.`);
			continue;
		}
		attributes[`data-${key}`] = String(value);
	}
	return attributes;
}

/**
 * The `data-*` attributes of a `data` prop (`{ kind: 'host' }` gives `data-kind="host"`), for a host that finds the element again.
 * Shared by every component with a `data` prop (Badge, Text) so they cannot drift. Values are written as text.
 * Not `dataAttributesOf` (stackSemantics.ts): that one filters the `data-*` keys of a props object, this one builds them from a record.
 */
export function dataAttributes(data: Record<string, string | number | boolean> | undefined): Record<string, string> {
	return Object.fromEntries(Object.entries(data ?? {}).map(([key, value]) => [`data-${key}`, String(value)]));
}
