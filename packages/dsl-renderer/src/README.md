# src

Source of `@wadeck-app/dsl-renderer`: runtime renderer, page runner, Vite build plugins and compiler, and violation rules.

- `build/`: Vite plugins, DSL compiler, static checks (Node-side).
- `engine/`: node renderer, expressions, dev-time warnings.
- `feedback/`: notifier, banner and confirm contexts.
- `hostTypes/`: contracts for host-registered source and action types.
- `pageRunner/`: page lifecycle, sources, queries, actions, `$vars`.
- `registry/`: registry fingerprint and unknown-component hook.
- `routing/`: `defineRoutes` typed API contracts.
- `validation/`: node key and prop checks shared by runtime and build.
- `violations/`: `violations` runner rules for app components and forks.
- `ComponentRegistry.ts`: registry and entry types.
- `compiledDslArtifact.ts`: isomorphic compiled-artifact and diagnostic types.
- `errors.ts`: `getErrorMessage`.
- `fakeHost.testkit.ts`: test-only fake host source and action types (not published).
- `index.ts`: public entry point of the package.
- `test-setup.ts`: vitest setup (jest-dom, real timers after each test).
- `vendor.d.ts`: type stubs for `js-yaml`.

Tests sit next to the code (`X.test.ts` tests `X.ts`; `fakeHost.testkit.test.ts` tests `fakeHost.testkit.ts`).
