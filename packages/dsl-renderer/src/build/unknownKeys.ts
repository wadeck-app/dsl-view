import type { z } from 'zod';

import type { CompiledDslDiagnostic } from '../compiledDslArtifact.js';
import { brainsRemovedProblem, EXTENSION_SLOT_TYPE, KNOWN_ACTION_KEYS, KNOWN_DSL_KEYS, omitNavKeys, pageSourceProblems, queryProblems, sourceProblems, typedActionProblems, untypedActionUrlProblem } from '../validation/dslKeys.js';
import type { ItemKeysSpec, MapSlotSpec } from '../validation/dslKeys.js';
import { checkItemKeys, checkNodeKeys, suggestKey } from '../validation/nodeKeyCheck.js';
import { findInvalidNodeProps } from '../validation/nodePropIssues.js';
import type { ActionTypeDescriptor } from '../hostTypes/actionTypes.js';
import { isTypedAction } from '../hostTypes/actionTypes.js';
import type { SourceTypeDescriptor } from '../hostTypes/sourceTypes.js';

/**
 * Knobs of the placement checks. `placement`: how a child in a slot that does not take it is reported, `error` (default, blocks) or
 * `warning` (an app module being migrated: same finding, does not block). `providedContexts`: contexts the app shell provides around
 * its views, never flagged as missing.
 */
export interface PlacementOptions {
	placement?: 'error' | 'warning';
	providedContexts?: string[];
	/** The host's source types (what it passes as `sourceTypes` to GenericPageRunner): an entry written with `$type` is checked against them. Without it such an entry is reported as unchecked. */
	sourceTypes?: Readonly<Record<string, SourceTypeDescriptor>>;
	/** The host's action types (what it passes as `actionTypes` to GenericPageRunner): a `$actions` / `$queries` entry written with `$type` is checked against them. */
	actionTypes?: Readonly<Record<string, ActionTypeDescriptor>>;
}

// Isomorphic and React-free on purpose: a CLI can validate author views against a JSON manifest of the
// built-in components without loading the renderer or the generated entries.

/** What the walker needs from one component. A `ComponentRegistryEntry` satisfies it structurally. */
export interface DslKeysEntry {
	knownKeys?: string[];
	allowedChildren?: Record<string, string[]>;
	mapSlots?: Record<string, MapSlotSpec>;
	itemKeys?: Record<string, ItemKeysSpec>;
	/** The component's registry category and tags: what a slot's `@slot tag:x` is matched against (a tag, or the category). */
	category?: string;
	tags?: string[];
	/** Contexts the component reads and the ones it provides to what it renders (from useContext / Provider). */
	requiresContext?: string[];
	providesContext?: string[];
	/** The components its render calls (JSX tags that are components), sorted: the component dependency tree. Absent when it calls none. */
	uses?: string[];
	/** Alternatives of which a node must write at least one (a group is props that go together): `[['urlParam'], ['value']]`. */
	requiresOneOf?: string[][];
	/** The props that take an icon NAME (tag `@iconProp`): a check compares what a view writes there with the icon vocabulary of the installed dsl-ui. */
	iconProps?: string[];
	/** A context the host must provide when a prop has a value (`placement: trail` needs `HeaderActionsContext`). */
	requiresContextWhen?: Array<{ context: string; prop: string; value: string }>;
	nodeSchema?: z.ZodSchema;
	/** The generated schema of the component's props (a registry entry carries it outside production). A JSON manifest has none. */
	propSchema?: z.ZodSchema;
}

/** Component name -> key metadata. A `ComponentRegistry` is a valid manifest; so is the JSON produced by `buildKnownKeysManifest`. */
export type DslKeysManifest = Record<string, DslKeysEntry>;

/** Serializable subset of a registry (no render functions, no schemas), meant to be shipped as JSON. */
export function buildKnownKeysManifest(
	entries: Array<{ name: string; knownKeys?: string[]; allowedChildren?: Record<string, string[]>; mapSlots?: Record<string, MapSlotSpec>; itemKeys?: Record<string, ItemKeysSpec>; category?: string; tags?: string[]; requiresContext?: string[]; providesContext?: string[]; uses?: string[]; iconProps?: string[]; requiresOneOf?: string[][]; requiresContextWhen?: Array<{ context: string; prop: string; value: string }> }>
): DslKeysManifest {
	const manifest: DslKeysManifest = {};
	for (const entry of [...entries].sort((a, b) => a.name.localeCompare(b.name))) {
		manifest[entry.name] = {
			...(entry.knownKeys ? { knownKeys: [...entry.knownKeys].sort() } : {}),
			...(entry.allowedChildren && Object.keys(entry.allowedChildren).length > 0 ? { allowedChildren: entry.allowedChildren } : {}),
			...(entry.mapSlots && Object.keys(entry.mapSlots).length > 0 ? { mapSlots: entry.mapSlots } : {}),
			...(entry.itemKeys && Object.keys(entry.itemKeys).length > 0 ? { itemKeys: entry.itemKeys } : {}),
			...(entry.category ? { category: entry.category } : {}),
			...(entry.tags && entry.tags.length > 0 ? { tags: [...entry.tags] } : {}),
			...(entry.requiresContext && entry.requiresContext.length > 0 ? { requiresContext: [...entry.requiresContext] } : {}),
			...(entry.providesContext && entry.providesContext.length > 0 ? { providesContext: [...entry.providesContext] } : {}),
			...(entry.uses && entry.uses.length > 0 ? { uses: [...entry.uses] } : {}),
			...(entry.iconProps && entry.iconProps.length > 0 ? { iconProps: [...entry.iconProps].sort() } : {}),
			...(entry.requiresOneOf && entry.requiresOneOf.length > 0 ? { requiresOneOf: entry.requiresOneOf.map(group => [...group]) } : {}),
			...(entry.requiresContextWhen && entry.requiresContextWhen.length > 0 ? { requiresContextWhen: entry.requiresContextWhen.map(condition => ({ ...condition })) } : {}),
		};
	}
	return manifest;
}

// Explicitly NOT verified here (documented, not a silent gap):
// - ctxSchema: depends on runtime $sources data, not available at compile time.
// - "$context.expose references missing ctx keys": same reason, ctx keys come from
//   runtime $sources/$vars data. DslRenderer.tsx keeps checking both at runtime.
function describeValue(value: unknown): string {
	if (value === null) return 'null';
	if (Array.isArray(value)) return 'a list';
	return typeof value;
}

// `parent` names the component whose slot holds `node`; it is the diagnostic's type when `node` has none of its own.
// Neither case renders anything at runtime (renderChildren drops non-maps, DslRenderer renders nothing without a
// `$type`), so both are errors here: a silently blank node is the failure this check exists to prevent.
function walk(node: unknown, manifest: DslKeysManifest, nodePath: string, diagnostics: CompiledDslDiagnostic[], skipType?: (type: string) => boolean, parent = '(document)', ctxStack: readonly string[] = [], placement: PlacementOptions = {}): void {
	if (!node || typeof node !== 'object' || Array.isArray(node)) {
		diagnostics.push({
			severity: 'error',
			type: parent,
			nodePath,
			code: 'invalid-node',
			message: `[${parent}] ${nodePath} must be a DSL node (a map with a $type), got ${describeValue(node)}: it renders nothing`,
		});
		return;
	}
	const record = node as Record<string, unknown>;
	const type = record['$type'];
	if (typeof type !== 'string' || !type) {
		diagnostics.push({
			severity: 'error',
			type: parent,
			nodePath,
			code: 'missing-type',
			message: `[${parent}] ${nodePath} has no $type (got ${type === undefined ? 'nothing' : describeValue(type)}): it renders nothing`,
		});
		return;
	}

	if (type === EXTENSION_SLOT_TYPE) {
		// ExtensionSlot: no lookup, no recursion into `items` - only resolvable at runtime via $sources.
		return;
	}
	if (skipType?.(type)) {
		// skipType: types the manifest cannot describe (e.g. a component of another module). Never silent: said once per type.
		if (!diagnostics.some((d) => d.code === 'unchecked-component-type' && d.type === type)) {
			diagnostics.push({
				severity: 'warning',
				type,
				nodePath,
				code: 'unchecked-component-type',
				message: `[${type}] ${nodePath}: this type, its keys, children and contexts are NOT checked (skipType). Give its keys in the manifest to have it judged.`,
			});
		}
		return;
	}

	const entry = manifest[type];
	if (!entry) {
		diagnostics.push({
			severity: 'error',
			type,
			nodePath,
			code: 'unknown-component-type',
			message: `Unknown component type: ${type}`,
		});
		return;
	}

	for (const key of Object.keys(record)) {
		if (key.startsWith('$') && !KNOWN_DSL_KEYS.has(key)) {
			diagnostics.push({
				severity: 'error',
				type,
				nodePath,
				code: 'unknown-directive',
				message: `[${type}] unknown DSL directive: ${key}`,
			});
		}
	}

	diagnostics.push(...checkNodeKeys(record, type, nodePath, entry));
	diagnostics.push(...checkRequiredContext(type, nodePath, entry, manifest, ctxStack, placement.providedContexts ?? []));
	const childCtxStack = entry.providesContext && entry.providesContext.length > 0 ? [...ctxStack, ...entry.providesContext] : ctxStack;

	if (entry.nodeSchema) {
		const result = entry.nodeSchema.safeParse(record);
		if (!result.success) {
			for (const issue of result.error.issues) {
				diagnostics.push({
					severity: 'error',
					type,
					nodePath,
					code: 'node-schema',
					message: `[${type}] node schema error: ${issue.path.join('.') || 'root'}: ${issue.message}`,
				});
			}
		}
	}

	diagnostics.push(...checkPropValues(record, type, nodePath, entry));
	diagnostics.push(...checkPropGroups(record, type, nodePath, entry, placement.placement ?? 'error'));
	diagnostics.push(...checkHostContexts(record, type, nodePath, entry, ctxStack, placement.providedContexts));

	// Recursion is only possible via allowedChildren - the sole metadata that says
	// where child DSL nodes live in this component's props. A component with no
	// allowedChildren is a dead end for this walker (documented limitation).
	for (const slotKey of Object.keys(entry.allowedChildren ?? {})) {
		const slotValue = record[slotKey];
		// Absent: nothing to render. A string is an expression bound at runtime (`items: $sources.x`), unknowable here.
		if (slotValue === undefined || typeof slotValue === 'string') {
			continue;
		}
		if (!Array.isArray(slotValue)) {
			diagnostics.push({
				severity: 'error',
				type,
				nodePath,
				code: 'invalid-slot',
				message: `[${type}] "${slotKey}" must be a list of nodes (or an expression string), got ${describeValue(slotValue)}: it renders nothing`,
			});
			continue;
		}
		const allowedTags = entry.allowedChildren?.[slotKey] ?? [];
		slotValue.forEach((child, i) => {
			const childPath = `${nodePath}.${slotKey}[${i}]`;
			diagnostics.push(...checkSlotTags(child, slotKey, type, allowedTags, manifest, childPath, placement.placement ?? 'error'));
			walk(child, manifest, childPath, diagnostics, skipType, type, childCtxStack, placement);
		});
	}

	for (const [slotKey, spec] of Object.entries(entry.mapSlots ?? {})) {
		walkMapSlot(record[slotKey], slotKey, spec, type, manifest, nodePath, diagnostics, skipType, childCtxStack, placement);
	}

	for (const [propKey, spec] of Object.entries(entry.itemKeys ?? {})) {
		checkItemKeys(record[propKey], propKey, spec, type, `${nodePath}.${propKey}`, diagnostics);
	}
}

// A child may sit in a slot when one of its tags, or its category, is among the tags the slot allows (a slot of
// `atomic` components takes any atomic one). A slot that declares no tag takes anything, and a child whose entry carries
// neither category nor tags (a hand-written entry, a manifest older than this check) is not judged: nothing to compare.
function checkSlotTags(child: unknown, slotKey: string, parent: string, allowedTags: string[], manifest: DslKeysManifest, childPath: string, mode: 'error' | 'warning'): CompiledDslDiagnostic[] {
	if (allowedTags.length === 0 || !child || typeof child !== 'object' || Array.isArray(child)) {
		return [];
	}
	const childType = (child as Record<string, unknown>)['$type'];
	const childEntry = typeof childType === 'string' ? manifest[childType] : undefined;
	if (!childEntry || (childEntry.category === undefined && childEntry.tags === undefined)) {
		return [];
	}
	const carried = [...(childEntry.tags ?? []), ...(childEntry.category ? [childEntry.category] : [])];
	if (carried.some((tag) => allowedTags.includes(tag))) {
		return [];
	}
	return [
		{
			severity: mode,
			type: childType as string,
			nodePath: childPath,
			code: 'slot-tag-mismatch',
			message:
				`[${childType as string}] is not allowed in "${slotKey}" of ${parent}: the slot takes ${allowedTags.join(', ')} and ${childType as string} is ` +
				`${(childEntry.tags ?? []).length > 0 ? (childEntry.tags ?? []).join(', ') + ' (' + (childEntry.category ?? 'no category') + ')' : (childEntry.category ?? 'untagged')}. Put it where its kind is accepted, or use a component the slot takes.${mode === 'warning' ? ' (Reported as a warning while the page is being migrated: it will become an error.)' : ''}`,
		},
	];
}

// A context that some registry component provides (Form gives FormContext) should have that component above the one that needs
// it. A context no registry component provides is set up by the app (theme, toasts): not knowable here, never flagged.
// A WARNING, not an error, on purpose: requiresContext is detected from useContext calls, which cannot tell a required
// context from an optional one, and an app may provide a context its views never contain (measured on the real views of
// seven apps: RouterContext, AbParentContext). A slot-tag mismatch is exact, so that one blocks.
const providersCache = new WeakMap<DslKeysManifest, Map<string, string[]>>();
function providersOf(manifest: DslKeysManifest): Map<string, string[]> {
	let providers = providersCache.get(manifest);
	if (!providers) {
		providers = new Map();
		for (const [name, entry] of Object.entries(manifest)) {
			// A provider with no slot for nodes (RouterProvider) is set up by the app shell, never expected inside a view.
			const holdsNodes = Object.keys(entry.allowedChildren ?? {}).length > 0 || Object.keys(entry.mapSlots ?? {}).length > 0;
			if (!holdsNodes) {
				continue;
			}
			for (const context of entry.providesContext ?? []) {
				providers.set(context, [...(providers.get(context) ?? []), name]);
			}
		}
		providersCache.set(manifest, providers);
	}
	return providers;
}

function checkRequiredContext(type: string, nodePath: string, entry: DslKeysEntry, manifest: DslKeysManifest, ctxStack: readonly string[], providedContexts: readonly string[]): CompiledDslDiagnostic[] {
	const diagnostics: CompiledDslDiagnostic[] = [];
	for (const context of entry.requiresContext ?? []) {
		const providers = providersOf(manifest).get(context);
		// A component that provides the context it reads itself (a nested AbTest) is fine.
		if (providers && !ctxStack.includes(context) && !providedContexts.includes(context) && !(entry.providesContext ?? []).includes(context)) {
			diagnostics.push({
				severity: 'warning',
				type,
				nodePath,
				code: 'missing-context',
				message: `[${type}] needs ${context}, which no ancestor provides: put it inside ${providers.join(' or ')}.`,
			});
		}
	}
	return diagnostics;
}

// A prop value that only works when the host provides a context (PageHeader `placement: trail` and the shell's header slot).
// Judged only when the host declares what it provides (`providedContexts`): without that list the host is unknown. A warning,
// because the component still renders without it, just not as the author meant. An `$expression` value is not judged.
function checkHostContexts(record: Record<string, unknown>, type: string, nodePath: string, entry: DslKeysEntry, ctxStack: readonly string[], provided: readonly string[] | undefined): CompiledDslDiagnostic[] {
	if (!entry.requiresContextWhen) {
		return [];
	}
	const diagnostics: CompiledDslDiagnostic[] = [];
	if (provided === undefined) {
		// Nothing says what the host provides: the node cannot be judged, and saying nothing would look like a pass.
		for (const { context, prop, value } of entry.requiresContextWhen) {
			if (record[prop] === value) {
				diagnostics.push({
					severity: 'warning',
					type,
					nodePath,
					code: 'host-contexts-unchecked',
					message: `[${type}] ${prop}: ${value} needs ${context} from the host, and the compiler was not told what the host provides, so this is not checked. Pass the host's contexts as \`providedContexts\` (the names listed in HOST_CONTEXTS of @wadeck-app/dsl-ui).`,
				});
			}
		}
		return diagnostics;
	}
	for (const { context, prop, value } of entry.requiresContextWhen) {
		if (record[prop] === value && !provided.includes(context) && !ctxStack.includes(context)) {
			diagnostics.push({
				severity: 'warning',
				type,
				nodePath,
				code: 'missing-host-context',
				message: `[${type}] ${prop}: ${value} needs ${context} from the host, which does not provide it: the component renders in place instead. Run it in a host that provides ${context}, or drop ${prop}: ${value}.`,
			});
		}
	}
	return diagnostics;
}

// A component that needs one of several alternatives (SearchBar: `urlParam`, or `value`) throws at render when the node has none.
// A group holds when every prop of it is written with a non-empty value; a node that may inherit props is not blamed.
function checkPropGroups(record: Record<string, unknown>, type: string, nodePath: string, entry: DslKeysEntry, mode: 'error' | 'warning'): CompiledDslDiagnostic[] {
	const groups = entry.requiresOneOf;
	if (!groups || groups.length === 0 || record['$extends'] !== undefined) {
		return [];
	}
	const given = (key: string): boolean => record[key] !== undefined && record[key] !== null && record[key] !== '';
	if (groups.some(group => group.every(given))) {
		return [];
	}
	const wanted = groups.map(group => group.join(' + ')).join(' or ');
	return [
		{
			severity: mode,
			type,
			nodePath,
			code: 'missing-prop-group',
			message: `[${type}] needs ${wanted}: none of them is written, so it fails to render. Add one.${mode === 'warning' ? ' (Reported as a warning while the page is being migrated: it will become an error.)' : ''}`,
		},
	];
}

// The literal values the component's generated schema rejects: a typo'd enum, a map where a list is expected. These
// render something wrong with no error today, so a clear mismatch is an error. An `$expression` is never judged (the
// resolver below knows nothing), and a node that may get props from `$extends` is not blamed for the ones
// it does not set (those only exist at runtime), so a missing required prop is only a warning.
function checkPropValues(record: Record<string, unknown>, type: string, nodePath: string, entry: DslKeysEntry): CompiledDslDiagnostic[] {
	if (!entry.propSchema) {
		return [];
	}
	const mayInherit = record['$extends'] !== undefined;
	const diagnostics: CompiledDslDiagnostic[] = [];
	for (const issue of findInvalidNodeProps(record, type, entry.propSchema, {}, () => undefined)) {
		if (issue.present) {
			diagnostics.push({
				severity: 'error',
				type,
				nodePath,
				code: 'invalid-prop-value',
				message: `[${type}] "${issue.key}" expects ${issue.expected}${issue.subPath} but the YAML has ${issue.received}: the component ignores it or renders something unexpected`,
			});
		} else if (!mayInherit) {
			diagnostics.push({
				severity: 'warning',
				type,
				nodePath,
				code: 'missing-required-prop',
				message: `[${type}] "${issue.key}" is required (${issue.expected}) but the node does not set it: the component may render nothing useful`,
			});
		}
	}
	return diagnostics;
}

// A prop that is a map of named entries, each carrying one nested node (e.g. AbTest `variants.<key>.view`).
// Every shape error is reported: an entry that is not an object, an unknown key in it, a missing nested node.
function walkMapSlot(
	value: unknown,
	slotKey: string,
	spec: MapSlotSpec,
	type: string,
	manifest: DslKeysManifest,
	nodePath: string,
	diagnostics: CompiledDslDiagnostic[],
	skipType?: (type: string) => boolean,
	ctxStack: readonly string[] = [],
	placement: PlacementOptions = {}
): void {
	if (value === undefined) {
		return;
	}
	if (!value || typeof value !== 'object' || Array.isArray(value)) {
		diagnostics.push({
			severity: 'error',
			type,
			nodePath,
			code: 'invalid-map-slot',
			message: `[${type}] "${slotKey}" must be a map of named entries, each with: ${spec.keys.join(', ')}`,
		});
		return;
	}
	for (const [entryKey, entryValue] of Object.entries(value)) {
		const entryPath = `${nodePath}.${slotKey}.${entryKey}`;
		if (!entryValue || typeof entryValue !== 'object' || Array.isArray(entryValue)) {
			diagnostics.push({
				severity: 'error',
				type,
				nodePath: entryPath,
				code: 'invalid-map-slot',
				message: `[${type}] "${slotKey}.${entryKey}" must be a map with: ${spec.keys.join(', ')}`,
			});
			continue;
		}
		const entry = entryValue as Record<string, unknown>;
		for (const key of Object.keys(entry)) {
			if (!spec.keys.includes(key)) {
				const suggestion = suggestKey(key, spec.keys);
				diagnostics.push({
					severity: 'error',
					type,
					nodePath: entryPath,
					code: 'unknown-key',
					message:
						`[${type}] unknown key "${key}" in "${slotKey}.${entryKey}" - the renderer ignores it, so it has no effect.` +
						(suggestion ? ` Did you mean "${suggestion}"?` : '') +
						` Known keys: ${[...spec.keys].sort().join(', ')}`,
				});
			}
		}
		if (entry[spec.nodeKey] === undefined) {
			diagnostics.push({
				severity: 'error',
				type,
				nodePath: entryPath,
				code: 'invalid-map-slot',
				message: `[${type}] "${slotKey}.${entryKey}" has no "${spec.nodeKey}": nothing to render for this entry`,
			});
			continue;
		}
		walk(entry[spec.nodeKey], manifest, `${entryPath}.${spec.nodeKey}`, diagnostics, skipType, type, ctxStack, placement);
	}
}

function findSourceProblems($sources: unknown, diagnostics: CompiledDslDiagnostic[], sourceTypes?: Readonly<Record<string, SourceTypeDescriptor>>): void {
	// `$sources:` with nothing under it parses to null: no sources, nothing to check.
	if ($sources == null || typeof $sources !== 'object') return;
	for (const [name, raw] of Object.entries($sources as Record<string, unknown>)) {
		for (const problem of sourceProblems(name, raw, sourceTypes)) {
			diagnostics.push({ severity: problem.severity, type: '$sources', nodePath: `$sources.${name}`, code: problem.code, message: problem.message });
		}
	}
	for (const problem of pageSourceProblems($sources)) {
		diagnostics.push({ severity: problem.severity, type: '$sources', nodePath: '$sources', code: problem.code, message: problem.message });
	}
}

// Any value under `$brains` (even `null`) is the removed feature: the key itself is the error.
function findBrainProblems(doc: Record<string, unknown>, diagnostics: CompiledDslDiagnostic[]): void {
	if (!('$brains' in doc)) return;
	const problem = brainsRemovedProblem();
	diagnostics.push({ severity: problem.severity, type: '$brains', nodePath: '$brains', code: problem.code, message: problem.message });
}

function findQueryProblems($queries: unknown, diagnostics: CompiledDslDiagnostic[], actionTypes: Readonly<Record<string, ActionTypeDescriptor>> | undefined, actionNames: readonly string[]): void {
	if ($queries == null || typeof $queries !== 'object') return;
	for (const [name, raw] of Object.entries($queries as Record<string, unknown>)) {
		for (const problem of queryProblems(name, raw, actionTypes, actionNames)) {
			diagnostics.push({ severity: problem.severity, type: '$queries', nodePath: `$queries.${name}`, code: problem.code, message: problem.message });
		}
	}
}

// `reloadSources: [name]` of an action (typed or not) must name a `$sources` entry: a typo reloads nothing, and the runner only warns in development.
function findUnknownReloadSources($actions: unknown, $sources: unknown, diagnostics: CompiledDslDiagnostic[]): void {
	if ($actions == null || typeof $actions !== 'object') return;
	const sourceNames = $sources != null && typeof $sources === 'object' ? Object.keys($sources) : [];
	for (const [name, spec] of Object.entries($actions as Record<string, unknown>)) {
		const names = spec != null && typeof spec === 'object' ? (spec as { reloadSources?: unknown }).reloadSources : undefined;
		if (!Array.isArray(names)) continue;
		for (const source of names) {
			if (typeof source !== 'string' || sourceNames.includes(source)) continue;
			const suggestion = suggestKey(source, sourceNames);
			diagnostics.push({
				severity: 'error',
				type: '$actions',
				nodePath: `$actions.${name}`,
				code: 'unknown-reload-source',
				message:
					`[$actions.${name}] reloadSources names "${source}", which is not a source of this page, so nothing is reloaded for it.` +
					(suggestion ? ` Did you mean "${suggestion}"?` : '') +
					` Sources: ${sourceNames.length > 0 ? sourceNames.join(', ') : '(no $sources)'}.`,
			});
		}
	}
}

function findUnknownActionKeys(
	$actions: unknown,
	diagnostics: CompiledDslDiagnostic[],
	actionTypes?: Readonly<Record<string, ActionTypeDescriptor>>,
	actionNames: readonly string[] = []
): void {
	// `$actions:` with nothing under it parses to null: no actions, nothing to check.
	if ($actions == null || typeof $actions !== 'object') return;
	const known: string[] = [...KNOWN_ACTION_KEYS];
	for (const [name, spec] of Object.entries($actions as Record<string, unknown>)) {
		// The string form is a url: untyped, so rejected.
		if (typeof spec === 'string') {
			const problem = untypedActionUrlProblem(name, spec)!;
			diagnostics.push({ severity: problem.severity, type: '$actions', nodePath: `$actions.${name}`, code: problem.code, message: problem.message });
			continue;
		}
		if (spec == null || typeof spec !== 'object') continue;
		// An entry written with `$type` is judged by its type: the keys of the untyped shape do not apply.
		if (isTypedAction(spec)) {
			for (const problem of typedActionProblems('$actions', name, spec, actionTypes, actionNames)) {
				diagnostics.push({ severity: problem.severity, type: '$actions', nodePath: `$actions.${name}`, code: problem.code, message: problem.message });
			}
			continue;
		}
		// An untyped entry with a url: the untyped http path was removed. Its other keys are not judged again here.
		const untypedUrl = untypedActionUrlProblem(name, spec);
		if (untypedUrl) {
			diagnostics.push({ severity: untypedUrl.severity, type: '$actions', nodePath: `$actions.${name}`, code: untypedUrl.code, message: untypedUrl.message });
			continue;
		}
		for (const key of Object.keys(spec)) {
			if (known.includes(key)) continue;
			const suggestion = suggestKey(key, known);
			diagnostics.push({
				severity: 'error',
				type: '$actions',
				nodePath: `$actions.${name}`,
				code: 'unknown-action-key',
				message:
					`[$actions.${name}] unknown action key "${key}" - it has no effect.` +
					(suggestion ? ` Did you mean "${suggestion}"?` : '') +
					` Known keys: ${known.join(', ')}`,
			});
		}
	}
}

// Generated entries drop their key lists in a production build (`knownKeys = []`, see entriesGenerator). Walking such a
// registry would report every authored key as unknown, or, worse, none: refuse, and say how to get the real lists.
// Heuristic on purpose (the entries can be bundled, so no identity marker survives): production AND at least two entries
// with a key list AND all of them empty. A shipped JSON manifest carries real lists, so it never matches.
function assertKeysNotStripped(manifest: DslKeysManifest): void {
	if (typeof process === 'undefined' || process.env['NODE_ENV'] !== 'production') {
		return;
	}
	const lists = Object.values(manifest).flatMap((entry) => (entry.knownKeys === undefined ? [] : [entry.knownKeys]));
	if (lists.length >= 2 && lists.every((list) => list.length === 0)) {
		throw new Error(
			'[findUnknownKeys] The component registry was loaded with NODE_ENV=production, which strips the known-keys lists ' +
				'from generated entries, so no authored key can be checked. Run the check with NODE_ENV=development, ' +
				'or pass the known-keys.json manifest instead of the registry.'
		);
	}
}

/**
 * Static check of one parsed DSL page against a manifest (a registry or the shipped known-keys JSON).
 * Page-level keys ($sources, $actions, $queries, $route, $vars, $brains, $nav*) are stripped first, like the runtime does.
 * Types not in the manifest are reported as `unknown-component-type`; pass `skipType` (e.g. `(t) => t.includes(':')`
 * for `<moduleId>:<Name>` dsl-lib components) to leave types the manifest cannot describe unchecked.
 * A document that is not a map (an empty file parses to nothing) is reported as `invalid-node`, not thrown on.
 */
export function findUnknownKeys(
	doc: Record<string, unknown>,
	manifest: DslKeysManifest,
	options?: { skipType?: (type: string) => boolean } & PlacementOptions
): CompiledDslDiagnostic[] {
	assertKeysNotStripped(manifest);
	const diagnostics: CompiledDslDiagnostic[] = [];
	if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
		diagnostics.push({
			severity: 'error',
			type: '(document)',
			nodePath: '$',
			code: 'invalid-node',
			message: `The page must be a YAML map with a $type, got ${describeValue(doc)}${doc === undefined || doc === null ? ' (an empty file?)' : ''}`,
		});
		return diagnostics;
	}
	// eslint-disable-next-line @typescript-eslint/no-unused-vars
	const { $sources, $actions, $queries, $route, $vars, $brains, ...pageNode } = doc;
	// Handlers of the page (`$actions` and `$queries`), for a key of a typed entry that points at another one.
	const actionNames = [...Object.keys(($actions ?? {}) as object), ...Object.keys(($queries ?? {}) as object)];
	findUnknownActionKeys($actions, diagnostics, options?.actionTypes, actionNames);
	findUnknownReloadSources($actions, $sources, diagnostics);
	findQueryProblems($queries, diagnostics, options?.actionTypes, actionNames);
	findSourceProblems($sources, diagnostics, options?.sourceTypes);
	findBrainProblems(doc, diagnostics);
	walk(omitNavKeys(pageNode), manifest, '$', diagnostics, options?.skipType, undefined, [], { placement: options?.placement, providedContexts: options?.providedContexts });
	return diagnostics;
}
