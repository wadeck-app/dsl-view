# validation

Checks on authored DSL nodes, shared by the runtime dev warnings (`engine/`) and the build-time compiler (`build/`) so both agree on what a mistake is. React-free.

- `dslKeys.ts`: known DSL keys, extension slot type, source, query and action key problems.
- `nodeKeyCheck.ts`: "is this authored key read by the component?", edit distance and key suggestions.
- `nodePropIssues.ts`: which props of a node the component's generated schema rejects.

Tests sit next to the code (`nodeKeyCheck*.test.ts` test `nodeKeyCheck.ts`). Named exception:
- `docAnchors.test.ts`: guards that consumer-doc sections referenced by the `dsl-view-consumer` skill still exist.
