/**
 * The `data-*` attributes of a `data` prop (`{ kind: 'host' }` gives `data-kind="host"`), for a host that finds the element again.
 * Shared by every component with a `data` prop (Badge, Text) so they cannot drift. Values are written as text.
 * Not `dataAttributesOf` (stackSemantics.ts): that one filters the `data-*` keys of a props object, this one builds them from a record.
 */
export function dataAttributes(data: Record<string, string | number | boolean> | undefined): Record<string, string> {
	return Object.fromEntries(Object.entries(data ?? {}).map(([key, value]) => [`data-${key}`, String(value)]));
}
