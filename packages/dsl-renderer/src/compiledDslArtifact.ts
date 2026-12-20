// Isomorphic (no fs/path/url): shared by src/build/dslCompiler.ts (Node-only compiler) and
// GenericPageRunner.tsx (browser runtime that consumes a compiled artifact). Keeping this
// split out means the browser bundle never pulls in fs/path transitively.

export const COMPILED_DSL_FORMAT_VERSION = 1;

export interface CompiledDslDiagnostic {
	severity: 'error' | 'warning';
	type: string;
	nodePath: string;
	code:
		| 'unknown-component-type'
		| 'unchecked-component-type'
		| 'unknown-directive'
		| 'node-schema'
		| 'unknown-key'
		| 'unchecked-keys'
		| 'invalid-map-slot'
		| 'invalid-item-keys'
		| 'unknown-action-key'
		| 'unknown-source-key'
		| 'unknown-query-key'
		| 'query-not-get'
		| 'query-without-url'
		| 'unresolved-source-placeholder'
		| 'deprecated-brain'
		| 'unknown-source-type'
		| 'source-types-unchecked'
		| 'source-type-problem'
		| 'unknown-action-type'
		| 'action-types-unchecked'
		| 'action-type-problem'
		| 'query-type-not-read'
		| 'typed-source-dependency'
		| 'source-dependency-unknown'
		| 'source-dependency-cycle'
		// A literal prop value the component's generated node schema rejects (wrong type, value outside the enum), or a
		// required prop the node does not set. Expressions ($...) are never judged: they only have a value at runtime.
		| 'invalid-prop-value'
		| 'missing-required-prop'
		// The prop value checks could not run: the registry carries no prop schemas (see dslCompiler).
		| 'unchecked-props'
		// A value where a DSL node is expected is not a map, or a node has no `$type`: either renders nothing.
		| 'invalid-node'
		| 'missing-type'
		// A slot (`items`) that is neither a list nor an expression string.
		| 'invalid-slot'
		// A child whose tags and category are none of the tags the slot allows (`@slot tag:x`).
		| 'slot-tag-mismatch'
		// A component under none of the registry components that provide a context it needs (ButtonSave outside a Form).
		| 'missing-context'
		| 'missing-prop-group'
		| 'missing-host-context'
		// A node needs a host context and the compiler was given no `providedContexts`: it could not judge it (a warning, so a pass is never silent).
		| 'host-contexts-unchecked'
		| 'unknown-icon';
	message: string;
}

export interface CompiledDslArtifact {
	formatVersion: number;
	registryFingerprint: string;
	compiledAt: string;
	sourcePath?: string;
	doc: Record<string, unknown>;
	diagnostics: CompiledDslDiagnostic[];
}
