# dsl-ui component public paths vs src layout (DSL-128)

Problem: `entriesGenerator` derives `@wadeck-app/dsl-ui/dist/components/<category>/<File>.js` from the scanned source path, so nesting `src/components/<category>/` changes a public path. Affected folders: display 81, layout 47, controls 35, form 34 files.

## Facts

- Consumers commit `generated/entries.tsx` (machine, orchestrator x2, app-core shell, task: 5 files). The build rewrites it; no test compares it with a fresh generation.
- app-core derives `componentTypes` from that file (`scripts/build-info.mjs:81-82`); the typed-binding check makes tsc resolve each emitted `import('...').<Name>Props`, so every emitted path must resolve in dsl-ui `dist` types.
- Hand-written deep imports of `dsl-ui/dist/components/...`: about 25 lines in 3 repos (app-core: `ResetHint.tsx` prod + about 19 test/fixture lines; task: 1; orchestrator: 1). `CopyButton` is in the root exports.
- app-core module bundles are path-independent: `appCoreShared` maps any `dsl-ui/dist/*` import to the root export by name.
- `Chart`, `Markdown`, `TimeBrush` are `React.lazy` with their own chunks; a by-name root import would pull them into the 1.36 MB index (not measured).
- dsl-renderer already publishes stable names over free file locations (`./violations/<rule>` in `exports`).

## Options

| | 1. Generator reads a manifest | 2. `exports` map per component | 3. One-time breaking move |
|---|---|---|---|
| Idea | dsl-ui build emits `components.manifest.json` (name -> dist path, lazy flag); generator resolves by name, not by source path | `package.json` `exports` keeps `./dist/components/<cat>/<File>.js` stable while src nests | move, regenerate, migrate hand-written imports |
| Consumer change | regenerate `entries.tsx` (already done on each bump) | none | regenerate + about 25 import lines in 3 repos |
| Cost | manifest emit + generator change + types path from manifest | about 200 entries to maintain: the stub-like layer the user refuses | moves + three repo PRs |
| Risk | generator and dsl-ui must ship together (manifest version check) | exports drift from files silently | a missed deep import breaks a consumer build |
| Reversible | yes | yes | no for consumers (paths published) |

## Recommendation

Option 1, preceded by the cheap part of option 3:

1. app-core switches the hand-written deep imports to root imports (`ResetHint` first); task and orchestrator do the same for their single line. No dsl-ui change needed, so it can start now.
2. dsl-ui build emits a manifest (component name -> dist path, lazy flag); the generator reads it from the installed package instead of deriving the path from the source path. A missing or stale manifest fails the build with an actionable message (no silent fallback).
3. Nest `src/components/<category>/` one category per commit, `violations check` after each (needs VCHECK-6 for `../../` imports).
4. Lazy entries keep a per-component dynamic import path taken from the manifest, so chunks stay separate.

Not chosen: option 2 (200 hand-kept entries, the stub pattern); option 3 alone (breaks every committed `entries.tsx` at once and cannot be rolled back).

Open: bundle-size effect of by-name root imports for eager entries is not measured; only matters if the manifest is later dropped in favour of root imports.
