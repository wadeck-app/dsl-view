# build

Node-side build tooling: Vite plugins that generate `src/generated/*` for a consuming app, and the DSL compiler with its static checks for CI. Files here may import `fs`; the isomorphic ones are marked below.

- `adapters/`: `ContractAdapter` implementations (Zod).
- `ContractAdapter.ts`: interface resolving a YAML URL to a contract route.
- `dslCompiler.ts`: `compileDslDocument` / `compileDslPagesDir`, YAML to `CompiledDslArtifact` plus static diagnostics.
- `dslConfig.ts`: reads and validates `dsl.config.yaml` at an app root.
- `entriesGenerator.ts`: Vite plugin scanning components for `@registryCategory` JSDoc and writing `entries.tsx`; also builds the known-keys manifest.
- `pageBindings.ts`: finds the props bound to `$sources.*` in a page (pure, Node-free).
- `pageTypesGenerator.ts`: Vite plugin writing `page-types.ts`, type assertions of bound props against the contract.
- `pathUtils.ts`: path-containment helper for the plugins (Windows safe).
- `routesGenerator.ts`: Vite plugin generating the page routes file from the YAML pages.
- `unknownIcons.ts`: reports icon names unknown to the installed dsl-ui (isomorphic).
- `unknownKeys.ts`: walks a page and reports unknown keys, invalid props and slot or context violations (isomorphic).
- `urlNormalizer.ts`: normalizes `{param}` / `:param` URLs to positional tokens for contract matching.
- `writeIfChanged.ts`: writes a generated file only when its content differs, to avoid needless Vite reloads.

Tests sit next to the code (`X.test.ts` tests `X.ts`). Named exceptions:
- `hostContexts.test.ts`, `propGroups.test.ts`, `slotConstraints.test.ts`: compiler checks for `@requiresContextWhen`, `@requiresOneOf` and slot constraints (through `unknownKeys.ts`).
- `entriesGenerator.*.test.ts`, `unknownKeys.*.test.ts`, `pageTypesGenerator.*.test.ts`: one facet each of the generator of the same name.
